import http.client
import json
import threading
import unittest
from unittest.mock import patch
from server import OrganizerServer, list_local_models, request_local_build, LocalFailure, local_model_name

VALID={'name':'qwen2.5:7b','model':'qwen2.5:7b','size':4700000000,'details':{'format':'gguf'}}

class FreeTests(unittest.TestCase):
    def test_list_filters_cloud_and_virtual(self):
        samples=[VALID, {**VALID,'name':'some:cloud'}, {**VALID,'name':'alias:7b','remote_host':'https://example.com'}, {**VALID,'name':'virtual:1b','size':100},{**VALID,'name':'unknown:7b','details':{}}]
        with patch('server.ollama_request',return_value={'models':samples}) as request:
            self.assertEqual(list_local_models(),['qwen2.5:7b'])
        self.assertEqual(request.call_args.args[0],'/api/tags')
        self.assertFalse(local_model_name('remote-cloud:latest'))
    def test_local_response_and_reject_remote_model(self):
        with patch('server.ollama_request',side_effect=[{'models':[VALID]},{'details':{'format':'gguf'}},{'done':True,'message':{'content':'SLOT 1: Ellen\nBody: CRIT Rate'}}]) as send:
            result=request_local_build('public source','qwen2.5:7b')
            self.assertTrue(result['local']);self.assertFalse(result['searched']);self.assertEqual(send.call_count,3)
            self.assertEqual(send.call_args.args[0],'/api/chat');payload=send.call_args.args[1];self.assertNotIn('tools',payload);self.assertFalse(payload['stream'])
        with patch('server.ollama_request',side_effect=[{'models':[VALID]},{'details':{'format':'gguf'},'remote_host':'https://example.com'}]) as send:
            with self.assertRaises(LocalFailure):request_local_build('demo','qwen2.5:7b')
            self.assertEqual(send.call_count,2)
    def test_routes_without_ollama_credentials_or_cost(self):
        seen=[]
        def build(prompt,model):seen.append((prompt,model));return {'text':'SLOT 1: Ellen','model':model,'local':True,'searched':False}
        srv=OrganizerServer(('127.0.0.1',0),model_list=lambda:['qwen2.5:7b'], build=build)
        th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
        try:
            def call(method,path,body=None,headers=None):
                c=http.client.HTTPConnection('127.0.0.1',srv.server_port,timeout=5)
                try:
                    c.request(method,path,body=json.dumps(body).encode() if body is not None else None,headers=headers or {})
                    res=c.getresponse();return res.status,res.read(),res.headers
                finally:c.close()
            code,body,_=call('GET','/');self.assertEqual(code,200);self.assertIn(b'11.0 Free',body);self.assertNotIn(b'OpenAI API key',body)
            for path in ['/app.js','/data.js','/styles.css']:self.assertEqual(call('GET',path)[0],200)
            self.assertEqual(call('GET','/server.py')[0],404)
            headers={'Origin':srv.origin,'Content-Type':'application/json','Sec-Fetch-Site':'same-origin'}
            code,raw,_=call('GET','/api/status');data=json.loads(raw);self.assertTrue(data['local']);self.assertEqual(data['models'],['qwen2.5:7b']);self.assertNotIn('key',data)
            body={'prompt':'demo','model':'qwen2.5:7b'}
            self.assertEqual(call('POST','/api/build',body,{**headers,'Origin':'https://evil.example'})[0],403)
            self.assertEqual(call('POST','/api/connect',{'key':'never'},headers)[0],404)
            self.assertEqual(call('POST','/api/build',{'prompt':'demo','model':'demo:cloud'},headers)[0],400)
            self.assertEqual(seen,[])
            self.assertEqual(call('POST','/api/build',body,headers)[0],200);self.assertEqual(seen,[('demo','qwen2.5:7b')])
            srv.allow_ai=False;self.assertEqual(call('POST','/api/build',body,headers)[0],403)
        finally:srv.shutdown();srv.server_close();th.join(timeout=3)

if __name__=='__main__':unittest.main(verbosity=2)
