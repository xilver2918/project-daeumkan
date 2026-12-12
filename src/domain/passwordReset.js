import { appError } from './errors.js';

// 가입 여부를 드러내지 않도록, 계정이 없을 때도 같은 안내를 보여준다.
export const RESET_SENT_MESSAGE = '입력한 이메일로 가입된 계정이 있다면 비밀번호 재설정 메일을 보냈어요. 메일함과 스팸함을 확인해주세요.';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HIDDEN_ACCOUNT_ERRORS = new Set(['auth/user-not-found', 'auth/invalid-credential']);

export function validateResetEmail(email) {
  const value = String(email ?? '').trim();
  if (!value) return { value, error: '가입한 이메일을 입력해주세요.' };
  if (value.length > 254 || !EMAIL_PATTERN.test(value)) return { value, error: '올바른 이메일 주소를 입력해주세요.' };
  return { value, error: '' };
}

export async function requestPasswordReset({ authSDK, auth }, email) {
  const { value, error } = validateResetEmail(email);
  if (error) throw appError('daeumkan/invalid', error);
  auth.languageCode = 'ko';
  try {
    await authSDK.sendPasswordResetEmail(auth, value);
  } catch (failure) {
    if (!HIDDEN_ACCOUNT_ERRORS.has(failure?.code)) throw failure;
  }
  return RESET_SENT_MESSAGE;
}
