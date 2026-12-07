const msg = `Ji bilkul, maine **Preview App** panel aapke chat screen mein hamesha ke liye waapas chalu kar diya hai! 

Kyunki pichhli baar naya tab (new tab) aapke browser ne block kar diya tha, isliye ab preview **pehle ki tarah chat screen ke andar hi khulega**. Aapki aasaani ke liye, main yahan ek chhota sa "Test App" chala raha hoon taki aap khud dekh sakein ki Preview Panel waapas aa gaya hai aur kaam kar raha hai! 👇

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Preview Panel Test</title>
</head>
<body>
  <div class="card">
    <div class="icon">🚀</div>
    <h1>Preview App is Back!</h1>
    <p>Aapka preview panel ab successfully kaam kar raha hai.</p>
  </div>
</body>
</html>
\`\`\`

Ab aapko screen par **Preview App** dikh gaya hoga! Agar aap app ko wapas bade screen (New Tab) mein kholna chahein, toh isi preview panel ke upar bane **"Open in new tab" (↗️ icon)** par click kar sakte hain.`;
const matches = [...msg.matchAll(/```(?:[a-zA-Z]*\n?)?([\s\S]*?)```/g)];
console.log(matches.length);
if (matches.length > 0) {
  console.log(matches[0][1].includes('<!DOCTYPE'));
}
