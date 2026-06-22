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
    if (!email) return Alert.alert('錯誤', '請輸入 Email');
    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) return Alert.alert('錯誤', '請輸入密碼');
        await loginUser(email, password);
      } else if (mode === 'register') {
        if (!displayName) return Alert.alert('錯誤', '請輸入名稱');
        if (!password) return Alert.alert('錯誤', '請輸入密碼');
        if (password !== confirmPassword) return Alert.alert('錯誤', '兩次密碼不一致');
        if (password.length < 6) return Alert.alert('錯誤', '密碼至少需要 6 個字元');
        await registerUser(email, password, displayName);
      } else if (mode === 'forgot') {
        await resetPassword(email);
        Alert.alert('已寄出', '請檢查你的信箱，點擊連結重設密碼');
        setMode('login');
      }
    } catch (error: any) {
      const msg = error.code === 'auth/user-not-found' ? '找不到此帳號'
        : error.code === 'auth/wrong-password' ? '密碼錯誤'
        : error.code === 'auth/email-already-in-use' ? '此 Email 已被使用'
        : error.code === 'auth/invalid-email' ? 'Email 格式不正確'
        : error.message;
      Alert.alert('錯誤', msg);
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
          <Text style={styles.subtitle}>你的私人旅行記憶博物館</Text>
        </View>

        <View style={styles.form}>
          {mode === 'register' && (
            <TextInput
              style={styles.input}
              placeholder="你的名稱"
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
              placeholder="密碼"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          )}
          {mode === 'register' && (
            <TextInput
              style={styles.input}
              placeholder="確認密碼"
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
                {mode === 'login' ? '登入' : mode === 'register' ? '註冊' : '發送重設信件'}
              </Text>
            )}
          </TouchableOpacity>

          {mode === 'login' && (
            <>
              <TouchableOpacity onPress={() => setMode('register')}>
                <Text style={styles.link}>還沒有帳號？立即註冊</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMode('forgot')}>
                <Text style={styles.link}>忘記密碼？</Text>
              </TouchableOpacity>
            </>
          )}
          {mode === 'register' && (
            <TouchableOpacity onPress={() => setMode('login')}>
              <Text style={styles.link}>已有帳號？登入</Text>
            </TouchableOpacity>
          )}
          {mode === 'forgot' && (
            <TouchableOpacity onPress={() => setMode('login')}>
              <Text style={styles.link}>返回登入</Text>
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
