import { io } from 'socket.io-client';

async function testComms() {
  console.log('🧪 Starting Communication System Functional Test...');
  const SERVER_URL = 'http://127.0.0.1:3000';
  
  // 1. Check Server Connectivity
  try {
    const healthRes = await fetch(`${SERVER_URL}/health`);
    if (!healthRes.ok) throw new Error(`Health check failed with status ${healthRes.status}`);
    const health = await healthRes.json();
    console.log('✅ Server Health: OK', health);
  } catch (e: any) {
    console.error('❌ Server Connectivity: FAILED. Ensure "npm run server" is running.');
    process.exit(1);
  }

  // 2. Test Socket.io Connection
  const socket = io(SERVER_URL);
  
  const socketConnected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Socket connection timeout')), 5000);
    socket.on('connect', () => {
      clearTimeout(timeout);
      console.log('✅ Socket.io Connectivity: OK (ID:', socket.id, ')');
      resolve(true);
    });
  });

  try {
    await socketConnected;
  } catch (e: any) {
    console.error('❌ Socket.io Connectivity: FAILED.', e.message);
    process.exit(1);
  }

  // 3. Test Payload Transfer (REST -> Socket)
  console.log('📡 Testing Payload Transfer (REST -> DB -> Socket.io)...');
  
  const testPayload = {
    id: "TEST-001",
    firstName: "Test",
    middleName: "System",
    lastName: "User",
    age: 30,
    sex: "M",
    medicalStatus: "None",
    latitude: 13.4059,
    longitude: 123.3731,
    status: "Active",
    timestamp: new Date().toISOString()
  };

  const payloadReceived = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Payload transfer timeout')), 10000);
    socket.on('victim:created', (data) => {
      if (data.id === testPayload.id) {
        clearTimeout(timeout);
        console.log('✅ Payload Received via Socket: OK');
        console.log('📦 Data:', JSON.stringify(data, null, 2));
        resolve(data);
      }
    });
  });

  try {
    const postRes = await fetch(`${SERVER_URL}/victims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testPayload)
    });

    if (!postRes.ok) throw new Error(`POST /victims failed with status ${postRes.status}`);
    console.log('✅ Mock Alert Posted to REST API: OK');
    
    await payloadReceived;
    console.log('🏆 END-TO-END COMMS TEST PASSED!');
  } catch (e: any) {
    console.error('❌ Payload Transfer: FAILED.', e.message);
  } finally {
    socket.disconnect();
    process.exit(0);
  }
}

testComms();
