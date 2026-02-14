const fetch = require('node-fetch'); // Check if node-fetch is available or use built-in fetch in Node 18+

async function testEmail() {
    try {
        const response = await fetch('http://localhost:3000/api/test-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                to: 'delivered@resend.dev', // Safe testing email
                subject: 'Test form Nexus Agent',
                html: '<h1>It Works!</h1><p>Resend integration is active.</p>'
            })
        });
        
        const data = await response.json();
        console.log('Status:', response.status);
        console.log('Body:', data);
    } catch (e) {
        console.error('Error:', e);
    }
}

testEmail();
