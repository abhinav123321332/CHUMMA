// Feedback service for sound and haptic feedback on deposits

export interface FeedbackSettings {
  sound_enabled: boolean;
  haptic_enabled: boolean;
  sound_volume: number; // 0-100
}

const DEFAULT_SETTINGS: FeedbackSettings = {
  sound_enabled: true,
  haptic_enabled: true,
  sound_volume: 70,
};

// Success sound using Web Audio API
const playSuccessSound = (volume: number = 70): void => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Create oscillator for a pleasant "ding" sound
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    // Pleasant success tone - C5 note (523.25 Hz)
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
    oscillator.type = 'sine';
    
    // Volume envelope
    const normalizedVolume = (volume / 100) * 0.3; // Max 0.3 to avoid being too loud
    gainNode.gain.setValueAtTime(normalizedVolume, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
    
    // Add a second higher tone for "success" feeling
    const oscillator2 = audioContext.createOscillator();
    const gainNode2 = audioContext.createGain();
    
    oscillator2.connect(gainNode2);
    gainNode2.connect(audioContext.destination);
    
    // E5 note (659.25 Hz) - creates a pleasant major third
    oscillator2.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1);
    oscillator2.type = 'sine';
    
    gainNode2.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode2.gain.setValueAtTime(normalizedVolume, audioContext.currentTime + 0.1);
    gainNode2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);
    
    oscillator2.start(audioContext.currentTime + 0.1);
    oscillator2.stop(audioContext.currentTime + 0.4);
    
    console.log('[feedbackService] Playing success sound');
  } catch (error) {
    console.warn('[feedbackService] Could not play sound:', error);
  }
};

// Haptic feedback using Vibration API
const triggerHapticFeedback = (): void => {
  try {
    if ('vibrate' in navigator) {
      // Pattern: short-pause-long vibration for success feel
      navigator.vibrate([50, 50, 100]);
      console.log('[feedbackService] Triggered haptic feedback');
    } else {
      console.log('[feedbackService] Vibration API not supported');
    }
  } catch (error) {
    console.warn('[feedbackService] Could not trigger haptic:', error);
  }
};

// Main function to trigger deposit success feedback
export const triggerDepositFeedback = (settings: FeedbackSettings): void => {
  console.log('[feedbackService] Triggering deposit feedback:', settings);
  
  if (settings.sound_enabled) {
    playSuccessSound(settings.sound_volume);
  }
  
  if (settings.haptic_enabled) {
    triggerHapticFeedback();
  }
};

// Test feedback (for admin panel)
export const testFeedback = (type: 'sound' | 'haptic' | 'both', volume: number = 70): void => {
  if (type === 'sound' || type === 'both') {
    playSuccessSound(volume);
  }
  if (type === 'haptic' || type === 'both') {
    triggerHapticFeedback();
  }
};

export { DEFAULT_SETTINGS as DEFAULT_FEEDBACK_SETTINGS };
