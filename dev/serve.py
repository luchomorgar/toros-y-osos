import http.server, functools, socketserver
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory='site')
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
S(('0.0.0.0', 8123), H).serve_forever()
