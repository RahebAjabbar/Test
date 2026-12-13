"""Run the library's edge-tts tool with the HTTPS proxy passed to edge-tts (needed where traffic goes through a proxy)."""
import os, sys, runpy, edge_tts
P = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
_init = edge_tts.Communicate.__init__
def init(self, *a, **k):
    if P: k.setdefault('proxy', P)
    _init(self, *a, **k)
edge_tts.Communicate.__init__ = init
LIB = os.environ['LIB']
sys.argv = [LIB + '/core/tts/tts_zh.py'] + sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
