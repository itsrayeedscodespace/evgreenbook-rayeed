import React from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View, ActivityIndicator, useColorScheme } from 'react-native';
import { Formik } from 'formik';
import * as yup from 'yup';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/firebase/firebaseConfig';
import Toast from 'react-native-toast-message';
import { useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/theme';

const emailTimeout = 60;
// let ldSave: boolean;
// let timeSave: number;

const passwordResetSchema = yup.object().shape({
  email: yup
    .string()
    .email('Please enter a valid email')
    .required('Email is required'),
});

export default function ForgetScreen() {
  const [loading, setLoading] = React.useState(false);
  const [timerCount, setTimer] = React.useState(emailTimeout);

  // useFocusEffect(
  //   React.useCallback(() => {
  //     if (ldSave !== undefined && timeSave !== undefined) {
  //       setLoading(ldSave);
  //       setTimer(timeSave);
  //     }
  //     console.log('In:', ldSave, timeSave);
  //     return () => {
  //       // console.log('State:', loading, timerCount);
  //       console.log('Out:', loading, timerCount);
  //       ldSave = loading;
  //       timeSave = timerCount;
  //     }
  //   }, [])
  // );
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light']; // fallback to light theme

  const submit = async (values: { email: string }) => {
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, values.email);
      Toast.show({
        type: 'success',
        text1: 'You will receive a password reset email shortly if the account exists.',
        position: 'bottom'
      });

      setLoading(true);
      let interval = setInterval(() => {
        setTimer(last => {
          if (last === 0) {
            setLoading(false);
            clearInterval(interval);
            return emailTimeout;
          } else {
            console.log('Timer:', last);
            return last - 1;
          }
        })
      }, 1000);

    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: err.code === 'auth/too-many-requests' ?
          'You are doing that too often. Please try again later.' :
          'Unknown error. Please try again later.',
        position: 'bottom'
      });
      console.log('Failed to send password reset:', err.message);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[styles.title, { color: theme.onBackground }]}>Forgot Password</Text>
      <Text style={[styles.info, { color: theme.onSurfaceVariant }]}>
        Enter your account email and we&apos;ll send a password reset link.
      </Text>

      <Formik
        initialValues={{ email: '' }}
        validationSchema={passwordResetSchema}
        onSubmit={submit}
      >
        {({ handleChange, handleBlur, handleSubmit, values, errors, touched }: any) => (
          <>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surfaceContainerLow,
                  color: theme.onSurface,
                  borderColor: theme.outlineVariant,
                },
              ]}
              placeholder="Email"
              placeholderTextColor={theme.outline}
              keyboardType="email-address"
              autoCapitalize="none"
              onChangeText={handleChange('email')}
              onBlur={handleBlur('email')}
              value={values.email}
            />

            {errors.email && touched.email && (
              <Text style={[styles.errorText, { color: theme.error }]}>{errors.email}</Text>
            )}

            <TouchableOpacity
              style={[styles.button, {opacity: loading ? 0.3 : 1}, { backgroundColor: theme.primary }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.primary} />
              ) : (
                <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
                  Send Reset Email
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </Formik>
      {
      loading &&
      <Text style={[styles.info, {marginTop: 12, color: theme.onSurfaceVariant}]}>Please wait {timerCount} seconds before trying again.</Text>
      }
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  info: {
    fontSize: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginBottom: 0,
  },
  errorText: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  button: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16
  },
  buttonText: {
    fontSize: 16,
  },
});
