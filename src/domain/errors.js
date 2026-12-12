export function appError(code, message) {
  return Object.assign(new Error(message), { code });
}

export function errorMessage(error) {
  const messages = {
    'auth/invalid-credential': '이메일과 비밀번호를 확인해주세요.',
    'auth/user-not-found': '이메일과 비밀번호를 확인해주세요.',
    'auth/wrong-password': '이메일과 비밀번호를 확인해주세요.',
    'auth/invalid-email': '올바른 이메일 주소를 입력해주세요.',
    'auth/missing-email': '가입한 이메일을 입력해주세요.',
    'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인을 선택해주세요.',
    'auth/weak-password': '비밀번호가 보안 기준에 맞지 않아요. 8자 이상으로 입력해주세요.',
    'auth/password-does-not-meet-requirements': '프로젝트의 비밀번호 보안 기준을 충족하지 못했어요.',
    'auth/too-many-requests': '요청이 많아요. 잠시 후 다시 시도해주세요.',
    'auth/network-request-failed': '연결이 끊겼어요. 인터넷 연결을 확인하고 다시 시도해주세요.',
    'auth/operation-not-allowed': '이메일 로그인이 아직 활성화되지 않았어요. Firebase 설정을 확인해주세요.',
    'auth/user-disabled': '사용이 중지된 계정입니다.',
    'permission-denied': '이 기록에 접근할 권한이 없어요. 로그인 계정과 보안 규칙을 확인해주세요.',
    unavailable: '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요.',
    'deadline-exceeded': '서버 응답이 늦어지고 있어요. 연결을 확인한 뒤 다시 시도해주세요.',
    unauthenticated: '로그인이 필요해요. 다시 로그인해주세요.',
  };
  if (messages[error?.code]) return messages[error.code];
  if (error?.code?.startsWith('daeumkan/')) return error.message;
  return '요청을 완료하지 못했어요. 잠시 후 다시 시도해주세요.';
}
