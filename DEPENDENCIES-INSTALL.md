# Dependencies Installation Guide

## Required Packages

The serial communication feature requires the following additional packages that need to be installed.

### Serial Communication Package

The following packages are needed for Arduino serial communication:

```bash
npm install serialport @serialport/parser-readline
```

#### Package Details:

| Package | Version | Purpose |
|---------|---------|---------|
| `serialport` | ^10.0.1 | Opens and communicates with serial ports |
| `@serialport/parser-readline` | ^10.0.1 | Parses incoming serial data by line breaks |

### Already Included ✅

The following packages are already in your `package.json`:

| Package | Version | Purpose |
|---------|---------|---------|
| `express` | ^4.19.2 | Backend server framework |
| `cors` | ^2.8.5 | Cross-origin resource sharing |
| `socket.io` | ^4.7.5 | Real-time server-to-client communication |
| `socket.io-client` | ^4.7.5 | Real-time client-side communication |
| `dotenv` | ^16.4.5 | Environment variable management |

## Installation Steps

### Step 1: Navigate to Project Root

```bash
cd path/to/oMEfi-Working-Local-Web-With-Backend-main
```

### Step 2: Install Serial Packages

```bash
npm install serialport @serialport/parser-readline
```

**Expected Output:**
```
added 20 packages, and audited X packages in 5s

found 0 vulnerabilities
```

### Step 3: Verify Installation

Check that packages are added to `node_modules`:

```bash
ls node_modules | grep -i serial
# Should output:
# serialport
# @serialport
```

Or verify in `package.json`:
```bash
cat package.json | grep -A 5 "serialport"
```

### Step 4: Install Type Definitions (Optional but Recommended)

```bash
npm install --save-dev @types/serialport
```

This provides TypeScript type hints for better IDE support.

---

## Complete Installation Command

If you want to install everything at once:

```bash
npm install serialport @serialport/parser-readline @types/serialport --save-dev
```

---

## Platform-Specific Requirements

### Windows

1. **USB Drivers**: Install Arduino drivers from https://www.arduino.cc/en/software
2. **Visual C++ Build Tools** (if npm install fails):
   - Download from: https://visualstudio.microsoft.com/visual-cpp-build-tools/
   - Install "Desktop development with C++"

### Linux

Install build dependencies:
```bash
# Ubuntu/Debian
sudo apt-get install build-essential python3

# Fedora/RHEL
sudo dnf install gcc g++ make python3
```

### macOS

Install Xcode Command Line Tools:
```bash
xcode-select --install
```

---

## Troubleshooting Installation

### Error: "Python not found"

**Solution**: Install Python 3
```bash
# Windows
choco install python3
# or download from https://www.python.org/downloads/

# macOS
brew install python3

# Linux
sudo apt-get install python3
```

### Error: "npm ERR! code GYPERROR"

**Solution**: Install build tools
```bash
# Windows
npm install --global windows-build-tools

# Linux
sudo apt-get install build-essential

# macOS
xcode-select --install
```

### Error: "gyp ERR! find Python"

**Solution**: Set Python path
```bash
npm config set python /usr/bin/python3
```

### Module Not Found After Installation

**Solution**: Reinstall modules
```bash
# Clear cache
npm cache clean --force

# Reinstall
rm -rf node_modules package-lock.json
npm install
```

---

## Verify Everything is Working

### 1. Check Imports in TypeScript

Create a test file to verify imports work:

```bash
cat > server/test-serial.ts << 'EOF'
import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';

console.log('✅ Imports successful!');
EOF
```

Compile it:
```bash
npx tsx server/test-serial.ts
```

Expected output:
```
✅ Imports successful!
```

### 2. Test Backend Routes

Start the backend server:
```bash
npm run server
```

You should see:
```
🚀 Server running on http://localhost:3000
```

Test the serial endpoints:
```bash
# List ports
curl http://localhost:3000/serial/ports

# Check status
curl http://localhost:3000/serial/status
```

### 3. Connect Arduino

If you have an Arduino connected:
```bash
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
```

---

## Final Setup Checklist

- [ ] Installed `serialport` and `@serialport/parser-readline`
- [ ] Installed type definitions
- [ ] Verified imports work
- [ ] Backend server starts successfully
- [ ] Serial endpoints respond correctly
- [ ] Arduino receiver is connected via USB
- [ ] Correct serial port is identified
- [ ] Frontend can connect to backend via Socket.io

---

## Version Information

After installation, verify package versions:

```bash
npm ls serialport
npm ls socket.io
npm ls express
```

Current recommended versions:
```
serialport@^10.0.1
@serialport/parser-readline@^10.0.1
socket.io@^4.7.5
express@^4.19.2
```

---

## Next Steps

1. ✅ Install required packages
2. Read [SETUP-SERIAL.md](./SETUP-SERIAL.md) for backend configuration
3. Read [DATA-FLOW.md](./DATA-FLOW.md) for architecture overview
4. Test serial connection with Arduino receiver
5. Activate emergency alert from transmitter
6. Verify alerts appear in frontend application

---

## Support

For installation issues:
1. Check platform-specific requirements above
2. Verify Node.js version: `node --version` (should be 16+)
3. Try clearing npm cache: `npm cache clean --force`
4. Check npm logs: `npm install --loglevel=verbose`
5. See [SETUP-SERIAL.md](./SETUP-SERIAL.md#troubleshooting) for more troubleshooting

**Version**: 1.0  
**Last Updated**: May 4, 2024
