
async function test() {
  try {
    const response = await fetch('http://localhost:3000/api/leads/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leads: [
          {
            name: "Test Lead",
            email: "test-debug-email@example.com",
            source: "Email",
            status: "Nuevo"
          }
        ]
      })
    });

    const data = await response.json();
    console.log('Status:', response.status);
    console.log('Response:', JSON.stringify(data, null, 2));

  } catch (error) {
    console.error('Fetch error:', error);
  }
}

test();
