const express = require('express');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const mime = require('mime-types');
const app = express();
const PORT = 8000;

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

const BUCKET = process.env.S3_BUCKET;

app.get('*', async (req, res) => {
  try {
    const hostname = req.hostname;
    const subdomain = hostname.split('.')[0];
    let key = `__outputs/${subdomain}${req.path}`;
    if (req.path === '/' || req.path === '') {
      key = `__outputs/${subdomain}/index.html`;
    }

    const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const data = await s3.send(command);

    const contentType = mime.lookup(key) || data.ContentType || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    if (data.CacheControl) res.setHeader('Cache-Control', data.CacheControl);

    data.Body.pipe(res);
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404) {
      return res.status(404).send('Not Found');
    }
    console.error('S3 proxy error:', err);
    res.status(500).send('Proxy failed');
  }
});

app.listen(PORT, () => console.log(`Reverse Proxy Running on ${PORT}...`));