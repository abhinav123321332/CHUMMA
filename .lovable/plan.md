

# Display Deposit Image During Processing

## Overview

Add functionality to display the captured or uploaded image in the UI while it's being analyzed for classification. This gives users visual feedback confirming which image is being processed, replacing the generic spinner with a meaningful preview.

## Current Flow

```text
User captures/uploads image → Generic spinner shown → Classification result
```

## New Flow

```text
User captures/uploads image → Image preview with overlay animation → Classification result
```

## UI Design

Replace the generic loader with the actual image being processed, plus a scanning animation overlay:

```text
+------------------------------------------+
|                                          |
|      ┌────────────────────────┐          |
|      │  [Captured/Uploaded    │  ← Image |
|      │   Image Preview]       │          |
|      │     ~~~scan line~~~    │  ← Animated overlay
|      │                        │          |
|      └────────────────────────┘          |
|                                          |
|         Analyzing image...               |
|                                          |
+------------------------------------------+
```

## Implementation Plan

### 1. Extend Session Store

Add new state to track the processing image:

| State | Type | Description |
|-------|------|-------------|
| `processingImage` | `string \| null` | Base64 or object URL of current image being analyzed |
| `isProcessing` | `boolean` | Whether image classification is in progress |

### 2. Update DepositMethodSelector

When camera captures or file is uploaded:
1. Create an object URL from the File
2. Store it in the session store as `processingImage`
3. Set `isProcessing = true`
4. After classification completes (success or error), clear the image

### 3. Create ImageProcessingOverlay Component

New component showing the image with an animated scanning effect:
- Displays the image in a rounded container
- Overlay with animated scan line (CSS keyframe animation)
- "Analyzing image..." text below
- Framer-motion for smooth transitions

### 4. Update DepositSessionUI

Replace the "Waiting for deposits..." card with the image processing overlay when an image is being analyzed:
- If `isProcessing && processingImage` exists → show image preview with animation
- Otherwise → show the existing waiting spinner

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `src/stores/sessionStore.ts` | Modify | Add `processingImage` and `isProcessing` state |
| `src/components/machine/ImageProcessingOverlay.tsx` | Create | New animated image preview component |
| `src/components/machine/DepositMethodSelector.tsx` | Modify | Set processing image before classification |
| `src/components/machine/DepositSessionUI.tsx` | Modify | Conditionally show image overlay |

## Technical Details

### Session Store Updates

```typescript
interface SessionState {
  // ... existing state
  processingImage: string | null;
  isProcessing: boolean;
  
  // ... existing actions
  setProcessingImage: (imageUrl: string | null) => void;
  setIsProcessing: (isProcessing: boolean) => void;
}
```

### ImageProcessingOverlay Component

Key features:
- Accepts `imageUrl` prop (base64 or blob URL)
- Uses CSS animation for scan line effect
- Framer-motion `AnimatePresence` for enter/exit transitions
- Rounded corners with shadow for image container
- Spinner icon overlaid on the image

### DepositMethodSelector Changes

```typescript
// Before calling classifyImageHTTP
const imageUrl = URL.createObjectURL(file);
useSessionStore.getState().setProcessingImage(imageUrl);
useSessionStore.getState().setIsProcessing(true);

// After classification (in finally block)
useSessionStore.getState().setProcessingImage(null);
useSessionStore.getState().setIsProcessing(false);
URL.revokeObjectURL(imageUrl); // Clean up memory
```

### DepositSessionUI Conditional Rendering

```typescript
{!isSessionComplete && (
  processingImage && isProcessing ? (
    <ImageProcessingOverlay imageUrl={processingImage} />
  ) : (
    // Existing "Waiting for deposits..." card
  )
)}
```

## Animation Details

The scan line animation uses CSS keyframes:

```css
@keyframes scan {
  0% { transform: translateY(-100%); }
  100% { transform: translateY(100%); }
}
```

This creates a glowing line that moves down over the image, giving a "scanning" effect similar to barcode readers.

## Memory Management

Important: Object URLs created with `URL.createObjectURL()` must be revoked to prevent memory leaks:
- Revoke in the `finally` block after classification
- Also revoke when component unmounts (cleanup effect)

## Edge Cases

1. **Classification fails**: Clear processing image, show error toast, return to waiting state
2. **User ends session while processing**: Clear processing image in cleanup
3. **Multiple rapid uploads**: Only show the most recent image (previous is replaced)
4. **Large images**: Object URLs handle any size efficiently

