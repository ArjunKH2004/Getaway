import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform, View } from 'react-native';
import { z } from 'zod';
import { NOTICE_VERSIONS } from '../../src/features/auth/consent';
import { rememberNext, safeNext } from '../../src/features/auth/next';
import { OAuthButtons, OrDivider } from '../../src/features/auth/OAuthButtons';
import { authMessage } from '../../src/features/auth/oauth';
import { analytics } from '../../src/lib/analytics';
import { supabase } from '../../src/lib/supabase';
import { Button, Card, Checkbox, Screen, Text, TextField, space } from '../../src/ui';
import { LegalLinks } from '../../src/features/auth/LegalLinks';

const schema = z.object({
  name: z.string().trim().min(1, 'Tell us what friends call you').max(80),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});
type Form = z.infer<typeof schema>;

export default function SignUp() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const target = safeNext(next);
  rememberNext(next);
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } });
  const ready = adult && terms;

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const emailRedirectTo = Platform.OS === 'web' ? `${window.location.origin}${target}` : Linking.createURL(target);
    const { data, error: err } = await supabase.auth.signUp({
      email: v.email,
      password: v.password,
      options: {
        emailRedirectTo,
        data: { display_name: v.name, is_adult_confirmed: true, terms_version: NOTICE_VERSIONS.terms },
      },
    });
    if (err) return setError(authMessage(err.message));
    analytics.track('sign_up', { method: 'email' });
    if (!data.session) setSentTo(v.email); // email verification required
  });

  if (sentTo) {
    return (
      <Screen>
        <Text variant="display">Check your email</Text>
        <Text variant="subtitle" tone="muted">
          We sent a link to {sentTo}. Open it on this phone to finish signing up.
        </Text>
        <Button title="I’ve verified, sign in" onPress={() => router.replace({ pathname: '/sign-in', params: { next: target } })} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">Create your account</Text>
      <Card style={{ gap: space.sm }}>
        <Checkbox checked={adult} onChange={setAdult} label="I’m 18 or older" />
        <Checkbox checked={terms} onChange={setTerms} label={<LegalLinks />} />
      </Card>
      {!ready ? (
        <Text variant="caption" tone="muted">Tick both boxes to continue.</Text>
      ) : null}
      <OAuthButtons next={target} disabled={!ready} onError={setError} />
      <OrDivider />
      <View style={{ gap: space.lg }}>
        <Controller control={control} name="name" render={({ field }) => (
          <TextField label="Your name" autoComplete="name" textContentType="name" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={formState.errors.name?.message} />
        )} />
        <Controller control={control} name="email" render={({ field }) => (
          <TextField label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={formState.errors.email?.message} />
        )} />
        <Controller control={control} name="password" render={({ field }) => (
          <TextField label="Password" secureTextEntry autoComplete="new-password" textContentType="newPassword" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={formState.errors.password?.message} hint="At least 8 characters" />
        )} />
      </View>
      {error ? <Text tone="sos" accessibilityLiveRegion="assertive">{error}</Text> : null}
      <Button title="Create account" onPress={() => onSubmit()} loading={formState.isSubmitting} disabled={!ready} />
      <Button title="I already have an account" variant="ghost" onPress={() => router.replace({ pathname: '/sign-in', params: { next: target } })} />
    </Screen>
  );
}
