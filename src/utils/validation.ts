// Email validation for institutional domain
const INSTITUTIONAL_DOMAIN = '@jecc.ac.in';

// Simple boolean check for email format
export function validateEmail(email: string): boolean {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Check if email is from institutional domain
export function isInstitutionalEmail(email: string): boolean {
  return email.toLowerCase().endsWith(INSTITUTIONAL_DOMAIN);
}

// Full validation with error messages
export function validateEmailFull(email: string): { isValid: boolean; error?: string } {
  if (!email) {
    return { isValid: false, error: 'Email is required' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' };
  }

  if (!email.toLowerCase().endsWith(INSTITUTIONAL_DOMAIN)) {
    return { 
      isValid: false, 
      error: `Only institutional emails (${INSTITUTIONAL_DOMAIN}) are allowed` 
    };
  }

  return { isValid: true };
}

// Simple boolean check for password
export function validatePassword(password: string): boolean {
  return !!password && password.length >= 6;
}

// Full validation with error messages
export function validatePasswordFull(password: string): { isValid: boolean; error?: string } {
  if (!password) {
    return { isValid: false, error: 'Password is required' };
  }

  if (password.length < 6) {
    return { isValid: false, error: 'Password must be at least 6 characters' };
  }

  return { isValid: true };
}

export function validateMachineName(name: string): { isValid: boolean; error?: string } {
  if (!name) {
    return { isValid: false, error: 'Machine name is required' };
  }

  if (name.length < 3) {
    return { isValid: false, error: 'Machine name must be at least 3 characters' };
  }

  // Alphanumeric and hyphens only
  const nameRegex = /^[a-zA-Z0-9-_]+$/;
  if (!nameRegex.test(name)) {
    return { isValid: false, error: 'Machine name can only contain letters, numbers, hyphens, and underscores' };
  }

  return { isValid: true };
}

export function getEmailUsername(email: string): string {
  return email.split('@')[0] || '';
}
