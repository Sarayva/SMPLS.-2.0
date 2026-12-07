import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from './config.js';

export async function signUp(nome, email, senha) {
  const credencial = await createUserWithEmailAndPassword(auth, email, senha);
  if (nome) {
    await updateProfile(credencial.user, { displayName: nome });
  }
  return credencial.user;
}

export async function signIn(email, senha) {
  const credencial = await signInWithEmailAndPassword(auth, email, senha);
  return credencial.user;
}

export async function signOut() {
  await firebaseSignOut(auth);
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function atualizarPerfil(dados) {
  await updateProfile(auth.currentUser, dados);
}

// Usuário logado, esperando o Firebase terminar de restaurar a sessão.
export async function usuarioAtual() {
  await auth.authStateReady();
  return auth.currentUser;
}

// Confere a senha da conta logada (usado pelo bloqueio por inatividade).
export async function confirmarSenha(senha) {
  const usuario = await usuarioAtual();
  if (!usuario?.email) throw Object.assign(new Error('Sem usuário logado.'), { code: 'sem-usuario' });
  await reauthenticateWithCredential(usuario, EmailAuthProvider.credential(usuario.email, senha));
}
