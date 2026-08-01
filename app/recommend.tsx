import React from 'react';
import { Text, StyleSheet, ScrollView, View, StatusBar, useColorScheme, TextInput, TouchableOpacity } from 'react-native';
import { Colors } from '@/constants/theme';
import { useRouter } from 'expo-router';
import { auth, db } from '@/firebase/firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import Toast from 'react-native-toast-message';

export default function Recommend() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const router = useRouter();

  const [businessName, setBusinessName] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [distance, setDistance] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [city, setCity] = React.useState('Atlanta');
  const [nearCharger, setNearCharger] = React.useState('');

const onSubmit = async () => {
  console.log('db:', db);
  // console.log('Current user:', auth.currentUser);
  console.log('Submitting recommendation...');
  if (!businessName || !address || !city || !category) {
    return Toast.show({
      type: 'error',
      text1: 'Please fill in required fields.',
      position: 'bottom',
    });
  }

  try {
    console.log('Attempting to add document to Firestore...');
    await addDoc(collection(db, 'recommendation'), {
      businessName: businessName,
      address: address,
      distance: distance ? Number(distance) : null,
      category: category,
      notes: notes,
      city: city.trim(), cityKey: city.trim().toLowerCase(), nearCharger: nearCharger.trim() || null,
      status: 'pending', submittedBy: auth.currentUser?.uid ?? 'anonymous',
      createdAt: serverTimestamp(),
    });

    Toast.show({
      type: 'success',
      text1: 'Recommendation received! Thank you!',
      position: 'bottom',
    });

    setBusinessName('');
    setAddress('');
    setDistance('');
    setCategory('');
    setNotes('');

    router.back();
  } catch (error) {
    console.error('Error adding recommendation:', error);
    Toast.show({
      type: 'error',
      text1: 'Failed to save. Please try again.',
      position: 'bottom',
    });
  }
};


  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.background }}
    >
      <StatusBar barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'} />

      <Text style={[styles.title, { color: theme.onBackground }]}>
        Don&apos;t see a business you know? Let us know!
      </Text>

      {/* Business Name */}
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.onBackground }]}>Business name (required)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
          value={businessName}
          onChangeText={setBusinessName}
          placeholder="e.g. Corner Cafe"
          placeholderTextColor={theme.onSurfaceVariant}
        />
      </View>
      <View style={styles.field}><Text style={[styles.label,{color:theme.onBackground}]}>City (required)</Text><TextInput style={[styles.input,{backgroundColor:theme.surfaceContainerHigh,color:theme.onSurface}]} value={city} onChangeText={setCity} placeholder="Atlanta" /></View>
      <View style={styles.field}><Text style={[styles.label,{color:theme.onBackground}]}>Nearby charging station</Text><TextInput style={[styles.input,{backgroundColor:theme.surfaceContainerHigh,color:theme.onSurface}]} value={nearCharger} onChangeText={setNearCharger} placeholder="Station name or address" /></View>

      {/* Address */}
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.onBackground }]}>Address (required)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
          value={address}
          onChangeText={setAddress}
          placeholder="Street, city, postcode"
          placeholderTextColor={theme.onSurfaceVariant}
        />
      </View>

      {/* Distance + Category */}
      <View style={styles.row}>
        <View style={[styles.halfField]}>
          <Text style={[styles.label, { color: theme.onBackground }]}>Distance (miles)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
            value={distance}
            onChangeText={(t) => setDistance(t.replace(/[^0-9.]/g, ''))}
            placeholder="0.5"
            keyboardType="decimal-pad"
            placeholderTextColor={theme.onSurfaceVariant}
          />
        </View>

        <View style={[styles.halfField]}>
          <Text style={[styles.label, { color: theme.onBackground }]}>Category</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
            value={category}
            onChangeText={setCategory}
            placeholder="e.g. Cafe, Shop"
            placeholderTextColor={theme.onSurfaceVariant}
          />
        </View>
      </View>

      {/* Notes */}
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.onBackground }]}>Notes</Text>
        <TextInput
          style={[styles.inputMultiline, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Any additional info (hours, accessibility, contact)"
          placeholderTextColor={theme.onSurfaceVariant}
          multiline
          numberOfLines={4}
        />
      </View>

      {/* Save Button */}
      <TouchableOpacity onPress={onSubmit} style={[styles.button, { backgroundColor: theme.primary }]}>
        <Text style={[styles.buttonText, { color: theme.onPrimary }]}>Save</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center'
  },
  field: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 15,
    borderColor: 'black',
    borderWidth: 2,
  },
  inputMultiline: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 15,
    textAlignVertical: 'top',
    borderColor: 'black',
    borderWidth: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfField: {
    flex: 1,
    marginRight: 8,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 8,
    marginTop: 20,
    alignItems: 'center',
  },
  buttonText: {
    fontWeight: '600',
    fontSize: 16,
  },
});
