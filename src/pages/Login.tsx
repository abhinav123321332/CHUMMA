import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Leaf, Mail, Lock, Eye, EyeOff, AlertCircle, User, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { signIn, signUp, resetPassword } from "@/services/authService";
import { validateEmail, validatePassword, isInstitutionalEmail } from "@/utils/validation";

type AuthMode = 'login' | 'signup' | 'forgot';

const DEPARTMENTS = [
  "Electrical and Electronics Engineering",
  "Electronics and Communication Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Computer Science Engineering",
  "Artificial Intelligence and Data Science",
  "Cyber Security",
  "Mechatronics Engineering",
  "Staffs and Faculty",
] as const;

interface FormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  name?: string;
  department?: string;
  general?: string;
}

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/dashboard";
  
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (mode === 'signup') {
      if (!name.trim()) {
        newErrors.name = "Full name is required";
      } else if (name.trim().length < 2) {
        newErrors.name = "Name must be at least 2 characters";
      }

      if (!department) {
        newErrors.department = "Please select your department";
      }
    }

    if (!email) {
      newErrors.email = "Email is required";
    } else if (!validateEmail(email)) {
      newErrors.email = "Please enter a valid email address";
    } else if (!isInstitutionalEmail(email)) {
      newErrors.email = "Please use your institutional email (@jecc.ac.in)";
    }

    if (mode !== 'forgot') {
      if (!password) {
        newErrors.password = "Password is required";
      } else if (!validatePassword(password)) {
        newErrors.password = "Password must be at least 6 characters";
      }
    }

    if (mode === 'signup') {
      if (!confirmPassword) {
        newErrors.confirmPassword = "Please confirm your password";
      } else if (password !== confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);
    setErrors({});
    setSuccessMessage("");

    try {
      if (mode === 'forgot') {
        const { error } = await resetPassword(email.trim().toLowerCase());
        
        if (error) {
          setErrors({ general: error.message });
          return;
        }
        
        setSuccessMessage("Password reset email sent! Check your inbox.");
        return;
      }

      if (mode === 'login') {
        const { data, error } = await signIn(email.trim().toLowerCase(), password);
        
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            setErrors({ general: "Invalid email or password. Please try again." });
          } else if (error.message.includes('Email not confirmed')) {
            setErrors({ general: "Please verify your email before signing in." });
          } else {
            setErrors({ general: error.message });
          }
          return;
        }
        
        if (data?.session) {
          navigate(from, { replace: true });
        }
      } else {
        const { data, error } = await signUp(
          email.trim().toLowerCase(), 
          password, 
          name.trim(),
          department
        );
        
        if (error) {
          if (error.message.includes('already registered') || error.message.includes('User already registered')) {
            setErrors({ general: "This email is already registered. Please sign in instead." });
          } else if (error.message.includes('rate limit')) {
            setErrors({ general: "Too many attempts. Please try again later." });
          } else {
            setErrors({ general: error.message });
          }
          return;
        }
        
        // Check if email confirmation is required
        if (data?.user && !data?.session) {
          setSuccessMessage("Account created! Please check your email to verify your account.");
          setMode('login');
          setPassword("");
          setConfirmPassword("");
        } else if (data?.session) {
          // Auto-confirmed, navigate to dashboard
          navigate(from, { replace: true });
        }
      }
    } catch (err) {
      console.error('Auth error:', err);
      setErrors({ general: "An unexpected error occurred. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setErrors({});
    setSuccessMessage("");
    setPassword("");
    setConfirmPassword("");
  };

  const toggleMode = () => {
    switchMode(mode === 'login' ? 'signup' : 'login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <Leaf className="h-10 w-10 text-primary" />
          <span className="text-3xl font-display font-bold text-gradient-primary">GreenArk</span>
        </Link>

        <Card className="shadow-elegant">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl">
              {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Create Account' : 'Reset Password'}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {mode === 'login' ? 'Sign in to continue recycling' : mode === 'signup' ? 'Join the recycling movement' : 'Enter your email to reset password'}
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Success Message */}
              {successMessage && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 text-primary text-sm">
                  <Leaf className="h-4 w-4 flex-shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* General Error */}
              {errors.general && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{errors.general}</span>
                </div>
              )}

              {/* Signup Fields */}
              {mode === 'signup' && (
                <>
                  {/* Full Name Input */}
                  <div className="space-y-2">
                    <label htmlFor="name" className="text-sm font-medium text-foreground">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="name"
                        type="text"
                        placeholder="Name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={`pl-10 ${errors.name ? "border-destructive focus-visible:ring-destructive" : ""}`}
                        autoComplete="name"
                      />
                    </div>
                    {errors.name && (
                      <p className="text-sm text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        {errors.name}
                      </p>
                    )}
                  </div>

                  {/* Department Dropdown */}
                  <div className="space-y-2">
                    <label htmlFor="department" className="text-sm font-medium text-foreground">
                      Department
                    </label>
                    <div className="relative">
                      <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
                      <Select value={department} onValueChange={setDepartment}>
                        <SelectTrigger 
                          id="department"
                          className={`pl-10 ${errors.department ? "border-destructive focus:ring-destructive" : ""}`}
                        >
                          <SelectValue placeholder="Select your department" />
                        </SelectTrigger>
                        <SelectContent className="bg-background border border-border shadow-lg z-50">
                          {DEPARTMENTS.map((dept) => (
                            <SelectItem key={dept} value={dept}>
                              {dept}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {errors.department && (
                      <p className="text-sm text-destructive flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        {errors.department}
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Email Input */}
              <div className="space-y-2">
                <label htmlFor="email" className="text-sm font-medium text-foreground">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="yourname@jecc.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`pl-10 ${errors.email ? "border-destructive focus-visible:ring-destructive" : ""}`}
                    autoComplete="email"
                  />
                </div>
                {errors.email && (
                  <p className="text-sm text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Password Input - hide for forgot mode */}
              {mode !== 'forgot' && (
                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium text-foreground">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder={mode === 'signup' ? "Create a password (min. 6 characters)" : "Enter your password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`pl-10 pr-10 ${errors.password ? "border-destructive focus-visible:ring-destructive" : ""}`}
                      autoComplete={mode === 'signup' ? "new-password" : "current-password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.password}
                    </p>
                  )}
                </div>
              )}

              {/* Confirm Password (Signup only) */}
              {mode === 'signup' && (
                <div className="space-y-2">
                  <label htmlFor="confirmPassword" className="text-sm font-medium text-foreground">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`pl-10 pr-10 ${errors.confirmPassword ? "border-destructive focus-visible:ring-destructive" : ""}`}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              {/* Forgot Password Link - only on login */}
              {mode === 'login' && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-sm text-primary hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              {/* Submit Button */}
              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                {isSubmitting 
                  ? (mode === 'login' ? "Signing in..." : mode === 'signup' ? "Creating account..." : "Sending...")
                  : (mode === 'login' ? "Sign In" : mode === 'signup' ? "Create Account" : "Send Reset Link")}
              </Button>
            </form>

            {/* Toggle Mode */}
            <div className="text-center mt-6">
              {mode === 'forgot' ? (
                <p className="text-sm text-muted-foreground">
                  Remember your password?
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="ml-1 text-primary hover:underline font-medium"
                  >
                    Sign in
                  </button>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {mode === 'login' ? "Don't have an account?" : "Already have an account?"}
                  <button
                    type="button"
                    onClick={toggleMode}
                    className="ml-1 text-primary hover:underline font-medium"
                  >
                    {mode === 'login' ? "Sign up" : "Sign in"}
                  </button>
                </p>
              )}
            </div>

            {/* Info Text */}
            <p className="text-xs text-muted-foreground text-center mt-4">
              Only @jecc.ac.in email addresses are allowed
            </p>
          </CardContent>
        </Card>

        {/* Back to Home */}
        <p className="text-center mt-6">
          <Link to="/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
            ← Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
