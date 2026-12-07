const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const replacement = `  const handleOpenNewTab = () => {
    const codeObj = getLatestCode();
    if (!codeObj) return;
    let doc = getIframeSrcDoc(codeObj.code);
    
    const backButtonHtml = \`
      <div id="mi-back-btn" style="position: fixed; top: 16px; left: 16px; z-index: 2147483647; background: rgba(15, 23, 42, 0.85); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); color: white; padding: 10px 18px; border-radius: 999px; font-family: system-ui, -apple-system, sans-serif; font-size: 14px; font-weight: 600; cursor: pointer; border: 1px solid rgba(255,255,255,0.15); box-shadow: 0 8px 32px rgba(0,0,0,0.4); display: flex; align-items: center; gap: 8px; transition: all 0.2s;" onclick="window.close(); if(!window.closed) { window.history.back(); }" onmouseover="this.style.background='rgba(30, 41, 59, 0.95)'" onmouseout="this.style.background='rgba(15, 23, 42, 0.85)'">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        Back to Chat
      </div>
    \`;

    if (doc.toLowerCase().includes('</body>')) {
      doc = doc.replace(/<\\/body>/i, \`\\n\${backButtonHtml}\\n</body>\`);
    } else {
      doc += \`\\n\${backButtonHtml}\`;
    }

    const blob = new Blob([doc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };`;

content = content.replace(
/  const handleOpenNewTab = \(\) => \{[\s\S]*?window\.open\(url, '_blank'\);\n  \};/,
  replacement
);

fs.writeFileSync('src/App.tsx', content);
