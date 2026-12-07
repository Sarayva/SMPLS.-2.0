import {
  createUserWithEmailAndPassword,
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

// A tela de descanso sai da conta por trás, mas a página só vai para o
// login quando alguém clica nela: até lá, a saída não é repassada às telas.
let segurandoSaida = false;
export function segurarSaidaNaTela() {
  segurandoSaida = true;
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, (user) => {
    if (!user && segurandoSaida) return;
    callback(user);
  });
}

export async function atualizarPerfil(dados) {
  await updateProfile(auth.currentUser, dados);
}

