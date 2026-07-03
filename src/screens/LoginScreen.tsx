import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, KeyboardAvoidingView,
  Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { loginUser, registerUser, resetPassword } from '../services/auth';

type Mode = 'login' | 'register' | 'forgot';

export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email) return Alert.alert('Error', 'Please enter your email.');
    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) return Alert.alert('Error', 'Please enter your password.');
        await loginUser(email, password);
      } else if (mode === 'register') {
        if (!displayName) return Alert.alert('Error', 'Please enter your name.');
        if (!password) return Alert.alert('Error', 'Please enter a password.');
        if (password !== confirmPassword) return Alert.alert('Error', 'Passwords do not match.');
        if (password.length < 6) return Alert.alert('Error', 'Password must be at least 6 characters.');
        await registerUser(email, password, displayName);
      } else if (mode === 'forgot') {
        await resetPassword(email);
        Alert.alert('Email sent', 'Check your inbox for a password reset link.');
        setMode('login');
      }
    } catch (error: any) {
      const msg = error.code === 'auth/user-not-found' ? 'Account not found.'
        : error.code === 'auth/wrong-password' ? 'Incorrect password.'
          : error.code === 'auth/email-already-in-use' ? 'This email is already in use.'
            : error.code === 'auth/invalid-email' ? 'Invalid email format.'
              : error.message;
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.logo}>✈️</Text>
          <Text style={styles.title}>Travel Museum</Text>
          <Text style={styles.subtitle}>Your personal travel memory museum</Text>
        </View>

        <View style={styles.form}>
          {mode === 'register' && (
            <TextInput
              style={styles.input}
              placeholder="Your name"
              value={displayName}
              onChangeText={setDisplayName}
              autoCapitalize="words"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {mode !== 'forgot' && (
            <TextInput
              style={styles.input}
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          )}
          {mode === 'register' && (
            <TextInput
              style={styles.input}
              placeholder="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />
          )}

          <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>
                {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Send Reset Email'}
              </Text>
            )}
          </TouchableOpacity>

          {mode === 'login' && (
            <>
              <TouchableOpacity onPress={() => setMode('register')}>
                <Text style={styles.link}>Don't have an account? Sign up</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMode('forgot')}>
                <Text style={styles.link}>Forgot password?</Text>
              </TouchableOpacity>
            </>
          )}
          {mode === 'register' && (
            <TouchableOpacity onPress={() => setMode('login')}>
              <Text style={styles.link}>Already have an account? Sign in</Text>
            </TouchableOpacity>
          )}
          {mode === 'forgot' && (
            <TouchableOpacity onPress={() => setMode('login')}>
              <Text style={styles.link}>Back to sign in</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f4' },
  inner: { flexGrow: 1, justifyContent: 'center', padding: 28 },
  header: { alignItems: 'center', marginBottom: 48 },
  logo: { fontSize: 56, marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '700', color: '#1a1a2e', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#8a8a9a' },
  form: { gap: 12 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e1d8',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1a1a2e',
  },
  button: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: '#8a8a9a', textAlign: 'center', fontSize: 14, marginTop: 8 },
});
