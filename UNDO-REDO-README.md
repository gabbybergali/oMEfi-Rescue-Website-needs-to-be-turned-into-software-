# Undo/Redo Commands for Dashboard Changes

## Quick Commands

### Undo All Changes (Modified → Original)
```bash
npm run undo
```

### Redo All Changes (Original → Modified)
```bash
npm run redo
```

## Manual Usage
```bash
node undo-redo.js undo
node undo-redo.js redo
```

## What Changes Toggle Between

### Original State (after undo):
- **Header**: "RescueOps"
- **Dependencies**: React/React-DOM in peerDependencies
- **Map Pins**: Priority-based (red for priority, blue for normal)
- **Alert Dots**: Priority-based (red for priority, blue for normal)

### Modified State (after redo):
- **Header**: "oMEfi"
- **Dependencies**: React/React-DOM in dependencies
- **Map Pins**: All red (emergency theme)
- **Alert Dots**: All red (emergency theme)

## Usage Notes
- The script tracks current state and prevents invalid operations
- After running undo/redo, restart dev server with `npm run dev`
- All changes are applied together as one atomic operation