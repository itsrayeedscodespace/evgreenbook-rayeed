import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Formik } from 'formik';
import { Image, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native';
import * as yup from 'yup';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/firebase/firebaseConfig';
import Toast from 'react-native-toast-message';
import { Colors } from '@/constants/theme';
import { OfficialProductBrand } from '@/components/OfficialProductBrand';

import * as Device from 'expo-device';
import * as Location from 'expo-location';
import { logUserLocation } from '@/services/firestoreLogger';

const loginValidationSchema = yup.object().shape({
  email: yup.string().email('Please enter a valid email').required('Email is required'),
  password: yup.string().min(6, ({ min }) => `Password must be at least ${min} characters`).required('Password is required'),
});

export default function Login() {
  const navigation = useRouter();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;

  const logLoginLocation = async (userId: string) => {
    const device_type = Device.modelName ?? 'Unknown Device';
    let city = 'Atlanta';
    let state = 'GA';
    let country = 'USA';

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getLastKnownPositionAsync({
          maxAge: 5 * 60 * 1000,
          requiredAccuracy: 5000,
        }) ?? await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const geo = await Location.reverseGeocodeAsync(loc.coords);
        if (geo.length > 0) {
          city = geo[0].city ?? city;
          state = geo[0].region ?? state;
          country = geo[0].country ?? country;
        }
      } else {
        console.warn('Location permission denied; using default location.');
      }
    } catch (locErr) {
      console.warn('Location lookup failed; using default location.', locErr);
    }

    await logUserLocation({ user_id: userId, city, state, country, device_type });
  };

  const submit = async (values: any) => {
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        values.email.trim(),
        values.password,
      );

      navigation.replace('/(tabs)/home');
      void logLoginLocation(credential.user.uid);
    }
    catch (error: any) {
      let message = 'Unknown error! Please try again later.';
      if (error.code === 'auth/user-not-found') {
        message = 'No account found for that email. Please sign up first.';
      } else if (error.code === 'auth/wrong-password') {
        message = 'Incorrect password. Please try again.';
      } else if (error.code === 'auth/invalid-credential') {
        message = 'Incorrect email or password. Please try again.';
      } else if (error.code === 'auth/email-already-in-use') {
        message = 'An account with that email already exists.';
      } else {
        message = error.message;
      }
      Toast.show({ type: 'error', text1: message, position: 'bottom' });
      console.log('Failed to sign in:', error.code, error.message);
    }
  };
 return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Image source={require('@/assets/images/greenbook-logo.png')} style={styles.logo} />
      <OfficialProductBrand />
      <Text style={[styles.title, { color: theme.onBackground }]}>Login</Text>

      <Formik
        validationSchema={loginValidationSchema}
        initialValues={{ email: '', password: '' }}
        onSubmit={submit}
      >
        {({ handleChange, handleBlur, handleSubmit, values, errors, touched, isValid }) => (
          <>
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
            {errors.email && touched.email && (
              <Text style={[styles.errorText, { color: theme.error }]}>{errors.email}</Text>
            )}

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
            {errors.password && touched.password && (
              <Text style={[styles.errorText, { color: theme.error }]}>{errors.password}</Text>
            )}

            <TouchableOpacity onPress={() => navigation.navigate('/forget')}>
              <Text style={[styles.forgotPassword, { color: theme.primary }]}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.primary }]}
              onPress={() => handleSubmit()}
              disabled={!isValid}
            >
              <Text style={[styles.buttonText, { color: theme.onPrimary }]}>Login</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('/signup')}>
              <Text style={[styles.signUp, { color: theme.onBackground }]}>
                Don’t have an account?{' '}
                <Text style={[styles.signUpLink, { color: theme.primary }]}>Sign Up</Text>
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
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    marginTop: 8,
    marginBottom: 28,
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
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 20,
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
