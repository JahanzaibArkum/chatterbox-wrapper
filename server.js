require('dotenv').config();
const WebSocket = require('ws');
const express = require('express');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 8080;

const BASETEN_API_KEY = process.env.BASETEN_API_KEY;
const BASETEN_URL = 'https://model-qjdvgm2q.api.baseten.co/environments/production/predict';

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

const wss = new WebSocket.Server({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('Vapi connected');

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data);

      if (message.text) {
        const response = await axios.post(
          BASETEN_URL,
          {
            text: message.text,
            audio_format: 'pcm',
            sample_rate: 16000,
          },
          {
            headers: {
              Authorization: `Api-Key ${BASETEN_API_KEY}`,
              'Content-Type': 'application/json',
            },
            responseType: 'arraybuffer',
          }
        );

        const audioBuffer = Buffer.from(response.data);
        const CHUNK_SIZE = 4096;

        for (let i = 0; i < audioBuffer.length; i += CHUNK_SIZE) {
          const chunk = audioBuffer.slice(i, i + CHUNK_SIZE);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(chunk);
          }
        }

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'audio_end' }));
        }
      }
    } catch (err) {
      console.error('Error:', err.message);
      ws.send(JSON.stringify({ type: 'error', message: err.message }));
    }
  });

  ws.on('close', () => console.log('Vapi disconnected'));
});