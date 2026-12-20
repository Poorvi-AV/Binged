import type { Session } from '@supabase/supabase-js';
import type { Profile } from './database.types';
import { supabase } from './supabase';

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('username_available', {
    p_username: username,
  });

  if (error) {
    throw error;
  }

  return Boolean(data);
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw error;
  }
  return data.session;
}

export async function getProfileById(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

export async function updateProfile(
  userId: string,
  updates: {
    username: string;
    display_name: string | null;
    bio: string | null;
  }
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      username: updates.username,
      display_name: updates.display_name,
      bio: updates.bio,
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw error;
  }
  if (!data.session) {
    throw new Error('No session returned after sign in.');
  }
  return data.session;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  username: string,
  displayName?: string
): Promise<{ session: Session | null; needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username,
        ...(displayName ? { display_name: displayName } : {}),
      },
    },
  });

  if (error) {
    throw error;
  }

  return {
    session: data.session,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  };
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}
