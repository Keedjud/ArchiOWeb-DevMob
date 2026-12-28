import app from '../app.js';
import { port } from '../config.js';

app.listen(port, function (error) {
  if (error) {
    throw error;
  }

  console.log(`Listening on http://localhost:${port}`);
});
