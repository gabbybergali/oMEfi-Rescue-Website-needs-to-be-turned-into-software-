import { SerialPort } from 'serialport';

async function listPorts() {
  try {
    const ports = await SerialPort.list();
    console.log('--- AVAILABLE SERIAL PORTS ---');
    if (ports.length === 0) {
      console.log('No serial ports found.');
    } else {
      ports.forEach((port) => {
        console.log(`${port.path}\t${port.manufacturer || 'Unknown'}\t${port.serialNumber || ''}`);
      });
    }
    console.log('-------------------------------');
  } catch (err) {
    console.error('Error listing ports:', err);
  }
}

listPorts();
