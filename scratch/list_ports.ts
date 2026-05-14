import { SerialPort } from 'serialport';

async function list() {
  const ports = await SerialPort.list();
  console.log("--- AVAILABLE SERIAL PORTS ---");
  ports.forEach(port => {
    console.log(`${port.path} - ${port.manufacturer || 'Unknown'}`);
  });
}

list().catch(console.error);
