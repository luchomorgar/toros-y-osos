const { PeerServer } = require('peer');
PeerServer({ port: 9000, path: '/', host: '127.0.0.1', allow_discovery: true }, s => console.log('peer server on', s.address()));
