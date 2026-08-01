import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Alert, useColorScheme } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Formik } from 'formik';
import * as yup from 'yup';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/firebase/firebaseConfig';
import Toast from 'react-native-toast-message';
// import { useAuth } from '../auth/authContext';
import { Colors } from '@/constants/theme';

const registerValidationSchema = yup.object().shape({
  email: yup.string().email('Please enter a valid email').required('Email is required'),
  password: yup.string().min(6, ({ min }) => `Password must be at least ${min} characters`).required('Password is required'),
});

export default function Register() {
  const navigation = useRouter();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;

  const submit = async (values: any) => {
    if (values.email !== values.confirmEmail) {
      return Toast.show({
        type: 'error',
        text1: 'Emails do not match!',
        position: 'bottom'
      });
    }
    if (values.password !== values.confirmPassword) {
      return Toast.show({
        type: 'error',
        text1: 'Passwords do not match!',
        position: 'bottom'
      });
    }

    try {
      await createUserWithEmailAndPassword(auth, values.email, values.password);
      Toast.show({
        type: 'success',
        text1: 'Account created!',
        position: 'bottom'
      });
      navigation.back(); // Go back to login
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: error.code?.includes('already-in-use') ?
          'An account is already associated with that email!' :
          'Unknown error occurred. Please try again later.',
        position: 'bottom'
      });
      console.log('Failed to create account:', error.message)
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Image source={require('@/assets/images/greenbook-logo.png')} style={styles.logo} />
      <Text style={[styles.title, { color: theme.onBackground }]}>Register</Text>

      <Formik
        validationSchema={registerValidationSchema}
        initialValues={{ email: '', confirmEmail: '', password: '', confirmPassword: '' }}
        onSubmit={submit}
      >
        {({ handleChange, handleBlur, handleSubmit, values, errors, touched, isValid }) => (
          <>
            {/* Email */}
            <View style={[styles.inputContainer, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Ionicons name="mail-outline" size={25} color={theme.onSurfaceVariant} style={styles.icon} />
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Email"
                placeholderTextColor={theme.onSurfaceVariant}
                keyboardType="email-address"
                onChangeText={handleChange('email')}
                onBlur={handleBlur('email')}
                value={values.email}
              />
            </View>

            {/* Confirm Email */}
            <View style={[styles.inputContainer, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Ionicons name="mail-outline" size={25} color={theme.onSurfaceVariant} style={styles.icon} />
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Confirm Email"
                placeholderTextColor={theme.onSurfaceVariant}
                keyboardType="email-address"
                onChangeText={handleChange('confirmEmail')}
                onBlur={handleBlur('confirmEmail')}
                value={values.confirmEmail}
              />
            </View>
            {errors.email && touched.email && (
              <Text style={[styles.errorText, { color: theme.error }]}>{errors.email}</Text>
            )}

            {/* Password */}
            <View style={[styles.inputContainer, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Ionicons name="lock-closed-outline" size={25} color={theme.onSurfaceVariant} style={styles.icon} />
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Password"
                placeholderTextColor={theme.onSurfaceVariant}
                secureTextEntry
                onChangeText={handleChange('password')}
                onBlur={handleBlur('password')}
                value={values.password}
              />
            </View>

            {/* Confirm Password */}
            <View style={[styles.inputContainer, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Ionicons name="lock-closed-outline" size={25} color={theme.onSurfaceVariant} style={styles.icon} />
              <TextInput
                style={[styles.input, { color: theme.onSurface }]}
                placeholder="Confirm Password"
                placeholderTextColor={theme.onSurfaceVariant}
                secureTextEntry
                onChangeText={handleChange('confirmPassword')}
                onBlur={handleBlur('confirmPassword')}
                value={values.confirmPassword}
              />
            </View>
            {errors.password && touched.password && (
              <Text style={[styles.errorText, { color: theme.error }]}>{errors.password}</Text>
            )}

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.primary }]}
              onPress={() => handleSubmit()}
              disabled={!isValid}
            >
              <Text style={[styles.buttonText, { color: theme.onPrimary }]}>Register</Text>
            </TouchableOpacity>

            {/* Back to Login */}
            <TouchableOpacity onPress={() => navigation.navigate('/')}>
              <Text style={[styles.signUp, { color: theme.onBackground }]}>
                Already have an account?{' '}
                <Text style={[styles.signUpLink, { color: theme.primary }]}>Login</Text>
              </Text>
            </TouchableOpacity>
          </>
        )}
      </Formik>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logo: {
    height: 200,
    width: 200,
    resizeMode: 'contain',
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    marginBottom: 40,
    fontWeight: 'bold',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 50,
    borderRadius: 8,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    height: '100%',
  },
  button: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonText: {
    fontSize: 18,
  },
  signUp: {},
  signUpLink: {
    fontWeight: 'bold',
  },
  errorText: {
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
});
