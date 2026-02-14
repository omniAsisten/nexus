
const fs = require('fs');
const html = fs.readFileSync('e:/nexus app/nexus-agent/page_dump.html', 'utf8');

const keywords = ['Nombre', 'Correo', 'Teléfono', '@', '4574'];

keywords.forEach(keyword => {
  let index = html.indexOf(keyword);
  while (index !== -1) {
    console.log(`\n--- Match for "${keyword}" at index ${index} ---`);
    console.log(html.substring(Math.max(0, index - 200), Math.min(html.length, index + 300)));
    index = html.indexOf(keyword, index + 1);
  }
});
