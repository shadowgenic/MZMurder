"""End-to-end stdio test. Only uses a temporary EXE, project and WebView2 profile."""
import base64
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import sys
import threading
from contextlib import contextmanager

seen = set()

@contextmanager
def server(exe):
    proc = subprocess.Popen([str(exe)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    timer = threading.Timer(100, proc.kill)
    timer.start()
    seq = 0
    def rpc(method, params, notify=False):
        nonlocal seq
        seq += 1
        msg = dict(jsonrpc='2.0', method=method, params=params)
        if not notify:
            msg['id'] = seq
        proc.stdin.write((json.dumps(msg, ensure_ascii=False)+'\n').encode('utf-8'))
        proc.stdin.flush()
        if not notify:
            line = proc.stdout.readline()
            assert line, (method, params.get('name'), proc.poll())
            reply = json.loads(line)
            assert reply['id'] == seq and 'result' in reply, str(reply)[:500]
            return reply['result']
    def call(tool, action=None, error=False, **args):
        if action:
            args['action'] = action
        result = rpc('tools/call', dict(name=tool, arguments=args))
        assert bool(result.get('isError')) == error, (tool, action, str(result)[:450])
        if error:
            return result['content'][0]['text']
        seen.add(tool)
        if tool == 'render' or tool=='view' and action=='capture':
            img = result['content'][1]
            assert img['type'] == 'image' and base64.b64decode(img['data']).startswith(b'\x89PNG')
        return json.loads(result['content'][0]['text'])
    try:
        assert rpc('initialize', {'protocolVersion':'2025-06-18'})['protocolVersion']=='2025-06-18'
        rpc('notifications/initialized', {}, True)
        assert rpc('ping', {}) == {}
        tools = rpc('tools/list', {})['tools']
        names = {t['name'] for t in tools}
        print('Negotiated',len(names),'tools',flush=True)
        assert len(names)==len(tools) and all(t['inputSchema']['type']=='object' for t in tools)
        yield call,names
    finally:
        proc.stdin.close()
        proc.wait(timeout=15)
        timer.cancel()
        assert proc.returncode==0, proc.returncode

def test(root):
    exe = root / 'HandoutStudioMcp.exe'
    shutil.copy2(Path(sys.argv[1] if len(sys.argv)>1 else 'bin/mcp/HandoutStudioMcp.exe'), exe)
    game = root/'洋館の夜'
    f = 'HO-1-1.htm'
    notes = str(root/'作者.json')
    with server(exe) as (call,names):
        assert call('workspace','status')['sample']
        assert call('workspace','create',path=str(game))['count']==0
        assert len(call('batch_create',actors=['灯','影'],phases=['事件当日','追加情報']))==4
        call('create',file='Info',title='全員へ',role='common',template='common')
        call('create',file='NPC-1',role='npc',actor='執事',template='npc')
        call('create',file='Solution',role='solution',template='solution')
        call('create',file='../illegal',error=True)
        assert call('manuscripts',suggest=True)['total']==7
        call('organize','metadata',file=f,meta={'voice':'私','memo':'作者専用','status':'執筆中'})
        call('organize','title',file=f,title='探偵 & 鍵')
        call('edit','replace',file=f,blocks=[{'kind':'h1','text':'鍵と手紙'},
            {'runs':[{'text':'灯','ruby':'あかり'},{'text':'の証言','bold':True}]},{'text':'Ａ１２　午後九時'}])
        call('format',file=f,paragraph=2,**{'from':0,'to':3,'color':'#992244'})
        call('edit','append',file=f,text='一時的')
        call('edit','undo',file=f)
        read = call('read',file=f,format='runs',author=True)
        assert read['meta']['memo']=='作者専用' and read['total']==3
        assert read['items'][2]['runs'][0]['color']=='#992244'
        assert call('clipboard','copy',file=f,paragraph=0)['length']==4
        call('clipboard','paste',file='Info',paragraph=0)
        assert call('proofread',query='鍵と手紙',file='Info')['total']==1
        call('edit','undo',file='Info')
        assert not (game/'html'/f).exists()
        assert call('timeline','cast')['columns']==['PC　灯','PC　影','NPC　執事']
        call('timeline','cell',column='PC　灯',time='19:00',text='行動表専用')
        call('timeline','row',time='25:00',error=True)
        call('timeline','column',column='裏方',position=0)
        assert call('timeline','read')['rows'][0]['cells'][1]=='行動表専用'
        call('disclosure','upsert',term='手紙',rules={'Info':'禁止',f:'必須'})
        assert call('proofread',file=f,query='手紙')['total']==1
        assert call('transform',file=f,letters='half',digits='half')['total']==1
        call('transform',file=f,letters='half',digits='half',apply=True)
        assert call('proofread',file=f,query='A12')['total']==1
        assert call('compare',file=f,other='Info')['total']
        call('settings',width=760,height=900,size=19,vars='1=八時',spellings='髙橋→高橋')
        call('dictionary','upsert',base='手紙',ruby='てがみ')
        assert call('themes','list')['total']==90
        assert len(call('themes','catalog')['options']['motif'])==79
        call('themes','register',name='試作',base='ネコ',style={'stamps':[{'motif':'mark40','x':40}]})
        call('design','apply',files=[f,'Info'],theme='試作')
        call('design','apply',file=f,style={'frame':'invalid'},error=True)
        assert call('design','get',file=f)[0]['style']['stamps'][0]['x']==40
        assert call('render',file=f,theme='星詠みの夜',pixelWidth=480)['width']==760
        assert call('render',file=f,pdfPage=0)['pages']>=1
        assert call('images','list')['images']==[]
        call('images','import',path=str(root/'wrong.txt'),error=True)
        pic=root/'鍵.png'
        pic.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='))
        assert call('images','import',path=str(pic))['name']==pic.name
        call('edit','append',file='Info',blocks=[{'image':pic.name}])
        assert not call('render',file='Info')['missing']
        print('Draft editing, worksheet, proofing, themes and native PNG render passed',flush=True)
        call('view','open',file=f)
        assert len(call('view','split',file='Info')['panes'])==2
        call('view','resize',weights=[3,4])
        call('view','merge')
        call('view','outline',file=f)
        call('view','capture')
        call('view','dismiss')
        assert 'Info.htm' in call('view','detach',file='Info')['detached']
        call('view','capture',file='Info')
        assert not call('view','dock',file='Info')['detached']
        call('workspace','save')
        assert not call('workspace','status')['unsaved']
        text = (game/'html'/f).read_text(encoding='utf-8')
        assert '作者専用' not in text and '行動表専用' not in text and 'mark40' in text
        call('edit','append',file=f,text='第二稿')
        call('workspace','save',file=f)
        rev = call('history','list',file=f)[0]
        assert '第二稿' not in call('history','read',file=f,revision=rev)['text']
        call('history','restore',file=f,revision=rev)
        call('edit','undo',file=f)
        call('organize','rename',file='Info',to='Rules',confirm=True)
        call('author_data','export',path=notes)
        call('author_data','export',path=str(game/'secret.json'),error=True)
        call('author_data','import',path=notes,confirm=True)
        pdf = dict(folder=str(root/'pdf'),files=[f,'Rules'])
        assert len(call('pdf',**pdf)['written'])==2
        assert call('pdf',**pdf)['skipped']==2
        assert call('pdf',combined='GM.pdf',**pdf)['written'][0]['pages']>=2
        assert (root/'pdf'/'GM.pdf').read_bytes().startswith(b'%PDF')
        assert names==seen, names-seen
        call('edit','append',file=f,text='再接続テスト')
    with server(exe) as (call,_):
        assert f in call('workspace','open',path=str(game))['unsaved']
        assert call('proofread',query='再接続テスト')['total']==1
        assert call('timeline','read')['rows'][0]['cells'][1]=='行動表専用'
        (game/'html'/f).write_text('外部変更',encoding='utf-8')
        call('workspace','save',error=True)
        assert (game/'html'/f).read_text(encoding='utf-8')=='外部変更'
        data=Path(call('workspace','status')['authorFolder'])/'studio.json'
        original=data.read_bytes()+b'\n'
        data.write_bytes(original)
        call('timeline','cast',error=True)
        assert data.read_bytes()==original
        call('workspace','open',path=str(game))
        call('timeline','cast')
    print('PASS',len(seen),'tools, actual PDFs, restart, draft recovery and external edit protection')

if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='HandoutMcpTest-',ignore_cleanup_errors=True) as folder:
        test(Path(folder))

