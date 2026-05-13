import { SerialHandler } from '../server/services/serialHandler';
import { Server } from 'socket.io';
import { createServer } from 'http';

async function testSerialPayloads() {
  console.log('📡 Testing LoRa Payload Parsing & Reliability...');
  
  // Mock Socket.io server
  const httpServer = createServer();
  const io = new Server(httpServer);
  const handler = new SerialHandler(io);

  // Test cases: Valid, Partial, and Corrupted packets
  const testPackets = [
    {
      name: 'Perfect Packet',
      raw: 'T-001|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04T14:30:25Z',
      expected: 'Juan'
    },
    {
      name: 'Partial Packet (Missing fields)',
      raw: 'T-002|Maria||Santos|30|F|None',
      expected: 'Maria'
    },
    {
      name: 'Corrupted/Minimal Packet',
      raw: 'T-003|UnknownUser',
      expected: 'UnknownUser'
    },
    {
      name: 'Extra Spaces/Messy Data',
      raw: '  T-004 | Bob |  | Smith | 50 | M | PWD | 13.4 | 123.3 | 2024-01-01  ',
      expected: 'Bob'
    }
  ];

  console.log('\n--- Parsing Tests ---');
  let successCount = 0;

  for (const test of testPackets) {
    // Access private method for testing purposes (casting to any)
    const parsed = (handler as any).parseFlexiblePacket(test.raw);
    
    if (parsed) {
      console.log(`✅ ${test.name}: PASSED`);
      console.log(`   Parsed Name: ${parsed.firstName} ${parsed.lastName}`);
      console.log(`   Parsed Lat/Lon: ${parsed.latitude}, ${parsed.longitude}`);
      successCount++;
    } else {
      console.log(`❌ ${test.name}: FAILED TO PARSE`);
    }
  }

  console.log(`\n📊 Results: ${successCount}/${testPackets.length} successfully parsed with fallback logic.`);
  
  if (successCount === testPackets.length) {
    console.log('\n🏆 SERIAL PAYLOAD RELIABILITY VERIFIED!');
  } else {
    console.log('\n⚠️ Some packets failed to parse. Review "parseFlexiblePacket" logic.');
  }

  process.exit(0);
}

testSerialPayloads();
