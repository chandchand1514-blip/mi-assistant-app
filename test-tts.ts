const text = "Hello this is a test. We are testing how we can break this into chunks and play them nicely.";
const chunks = [];
let currentChunk = '';
const words = text.split(' ');
for (const word of words) {
  if ((currentChunk + ' ' + word).length > 150) {
    chunks.push(currentChunk);
    currentChunk = word;
  } else {
    currentChunk = currentChunk ? currentChunk + ' ' + word : word;
  }
}
if (currentChunk) chunks.push(currentChunk);
console.log(chunks);
