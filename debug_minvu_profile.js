const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
    console.log('Launching browser...');
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    // Use a valid ID from the API dump
    const url = 'https://condominios.minvu.cl/administradores/4416'; 

    console.log(`Navigating to ${url}...`);

    try {
        await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
        
        console.log('Page loaded. waiting 5s...');
        await new Promise(r => setTimeout(r, 5000));
        
        const html = await page.content();
        console.log('HTML Length:', html.length);
        
        fs.writeFileSync('minvu_profile.html', html);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await browser.close();
    }
})();
