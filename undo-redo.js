#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Check current state by reading a file
function getCurrentState() {
  const appFile = path.join(__dirname, 'src/app/App.tsx');
  const content = fs.readFileSync(appFile, 'utf8');
  return content.includes('oMEfi'); // true if modified, false if original
}

function undo() {
  const isModified = getCurrentState();
  if (!isModified) {
    console.log('❌ Already in original state. Nothing to undo.');
    return;
  }

  console.log('🔄 Undoing all changes...');

  // 1. Header text: oMEfi → RescueOps
  const appFile = path.join(__dirname, 'src/app/App.tsx');
  let content = fs.readFileSync(appFile, 'utf8');
  content = content.replace('oMEfi', 'RescueOps');
  fs.writeFileSync(appFile, content);
  console.log('✓ Header: "oMEfi" → "RescueOps"');

  // 2. Dependencies: Move React/React-DOM back to peerDependencies
  const packageFile = path.join(__dirname, 'package.json');
  content = fs.readFileSync(packageFile, 'utf8');
  const packageJson = JSON.parse(content);
  delete packageJson.dependencies.react;
  delete packageJson.dependencies['react-dom'];
  packageJson.peerDependencies = {
    "react": "18.3.1",
    "react-dom": "18.3.1"
  };
  packageJson.peerDependenciesMeta = {
    "react": { "optional": true },
    "react-dom": { "optional": true }
  };
  fs.writeFileSync(packageFile, JSON.stringify(packageJson, null, 2));
  console.log('✓ Dependencies: React/React-DOM moved to peerDependencies');

  // 3. Map pins: Priority-based coloring
  const mapFile = path.join(__dirname, 'src/app/components/EmergencyMap.tsx');
  content = fs.readFileSync(mapFile, 'utf8');
  content = content.replace(/background: #EF4444;/g, 'background: ${isPriority ? "#EF4444" : "#3B82F6"};');
  content = content.replace(/box-shadow: 0 2px 8px rgba\(239,68,68,0.5\);/g, 'box-shadow: 0 2px 8px ${isPriority ? "rgba(239,68,68,0.5)" : "rgba(59,130,246,0.5)"};');
  content = content.replace(/background: rgba\(239,68,68,0.2\);/g, 'background: ${isPriority ? "rgba(239,68,68,0.2)" : "rgba(59,130,246,0.2)"};');
  fs.writeFileSync(mapFile, content);
  console.log('✓ Map pins: Back to priority-based red/blue coloring');

  // 4. Alert dots: Priority-based coloring
  const alertFile = path.join(__dirname, 'src/app/components/AlertCard.tsx');
  content = fs.readFileSync(alertFile, 'utf8');
  content = content.replace(
    '<div className="w-2.5 h-2.5 rounded-full bg-red-500" />',
    '<div\n            className={`w-2.5 h-2.5 rounded-full ${\n              isPriority ? "bg-red-500" : "bg-blue-500"\n            }`}\n          />'
  );
  content = content.replace(
    '<div className="absolute inset-0 rounded-full animate-ping opacity-50 bg-red-400" />',
    '<div\n              className={`absolute inset-0 rounded-full animate-ping opacity-50 ${\n                isPriority ? "bg-red-400" : "bg-blue-400"\n              }`}\n            />'
  );
  fs.writeFileSync(alertFile, content);
  console.log('✓ Alert dots: Back to priority-based red/blue coloring');

  console.log('✅ All changes undone! Now in original state.');
}

function redo() {
  const isModified = getCurrentState();
  if (isModified) {
    console.log('❌ Already in modified state. Nothing to redo.');
    return;
  }

  console.log('🔄 Redoing all changes...');

  // 1. Header text: RescueOps → oMEfi
  const appFile = path.join(__dirname, 'src/app/App.tsx');
  let content = fs.readFileSync(appFile, 'utf8');
  content = content.replace('RescueOps', 'oMEfi');
  fs.writeFileSync(appFile, content);
  console.log('✓ Header: "RescueOps" → "oMEfi"');

  // 2. Dependencies: Move React/React-DOM to dependencies
  const packageFile = path.join(__dirname, 'package.json');
  content = fs.readFileSync(packageFile, 'utf8');
  const packageJson = JSON.parse(content);
  packageJson.dependencies.react = "18.3.1";
  packageJson.dependencies['react-dom'] = "18.3.1";
  delete packageJson.peerDependencies;
  delete packageJson.peerDependenciesMeta;
  fs.writeFileSync(packageFile, JSON.stringify(packageJson, null, 2));
  console.log('✓ Dependencies: React/React-DOM moved to dependencies');

  // 3. Map pins: All red
  const mapFile = path.join(__dirname, 'src/app/components/EmergencyMap.tsx');
  content = fs.readFileSync(mapFile, 'utf8');
  content = content.replace(/background: \$\{isPriority \? "#EF4444" : "#3B82F6"\};/g, 'background: #EF4444;');
  content = content.replace(/box-shadow: 0 2px 8px \$\{isPriority \? "rgba\(239,68,68,0.5\)" : "rgba\(59,130,246,0.5\)"\};/g, 'box-shadow: 0 2px 8px rgba(239,68,68,0.5);');
  content = content.replace(/background: \$\{isPriority \? "rgba\(239,68,68,0.2\)" : "rgba\(59,130,246,0.2\)"\};/g, 'background: rgba(239,68,68,0.2);');
  fs.writeFileSync(mapFile, content);
  console.log('✓ Map pins: All pins now red');

  // 4. Alert dots: All red
  const alertFile = path.join(__dirname, 'src/app/components/AlertCard.tsx');
  content = fs.readFileSync(alertFile, 'utf8');
  content = content.replace(
    /<div\n            className=\{`w-2.5 h-2.5 rounded-full \$\{\n              isPriority \? "bg-red-500" : "bg-blue-500"\n            \}`\}\n          \/>/g,
    '<div className="w-2.5 h-2.5 rounded-full bg-red-500" />'
  );
  content = content.replace(
    /<div\n              className=\{`absolute inset-0 rounded-full animate-ping opacity-50 \$\{\n                isPriority \? "bg-red-400" : "bg-blue-400"\n              \}`\}\n            \/>/g,
    '<div className="absolute inset-0 rounded-full animate-ping opacity-50 bg-red-400" />'
  );
  fs.writeFileSync(alertFile, content);
  console.log('✓ Alert dots: All dots now red');

  console.log('✅ All changes redone! Now in modified state.');
}

// Main execution
const command = process.argv[2];

if (command === 'undo') {
  undo();
} else if (command === 'redo') {
  redo();
} else {
  console.log('Usage: node undo-redo.js <undo|redo>');
  console.log('');
  console.log('Commands:');
  console.log('  undo  - Undo all changes (modified → original state)');
  console.log('  redo  - Redo all changes (original → modified state)');
  console.log('');
  console.log('Current state:', getCurrentState() ? 'MODIFIED' : 'ORIGINAL');
}