const request = require('request');
const conf = require('./conf');

function githubToken(clientId, code) {
  return new Promise((resolve, reject) => {
    if (!clientId || clientId !== conf.values.githubClientId || !code) {
      reject(new Error('Invalid OAuth request.'));
      return;
    }
    request({
      method: 'POST',
      url: 'https://github.com/login/oauth/access_token',
      form: {
        client_id: conf.values.githubClientId,
        client_secret: conf.values.githubClientSecret,
        code,
      },
      headers: { Accept: 'application/json' },
      json: true,
    }, (err, res, body) => {
      if (err) {
        reject(err);
        return;
      }
      if (res && res.statusCode >= 200 && res.statusCode < 300 && body.access_token) {
        resolve(body.access_token);
      } else {
        reject(new Error('GitHub rejected the authorization code.'));
      }
    });
  });
}

exports.githubToken = (req, res) => {
  const body = req.body || {};
  githubToken(body.clientId, body.code)
    .then(
      token => res.set('Cache-Control', 'no-store').type('text/plain').send(token),
      () => res
        .status(400)
        .set('Cache-Control', 'no-store')
        .send('GitHub authorization failed.'),
    );
};
