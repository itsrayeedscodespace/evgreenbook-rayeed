import { PropsWithChildren, ReactNode, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '@/constants/theme';

export function Collapsible({ children, title, icon }: PropsWithChildren & { title: string; icon?: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light']; // fallback to light theme

  return (
    <View>
      <TouchableOpacity
        style={styles.heading}
        onPress={() => setIsOpen((value) => !value)}
        activeOpacity={0.8}>
        <Ionicons
          name={'chevron-forward'}
          size={18}
          color={theme.onSurfaceVariant}
          style={{ transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}
        />

        {icon}<Text style={[styles.text, { color: theme.onSurfaceVariant }]}>{title}</Text>
      </TouchableOpacity>
      {isOpen && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    fontSize: 16,
    fontFamily: 'sans-serif'
  },
  content: {
    marginTop: 6,
    marginLeft: 24,
  },
});
