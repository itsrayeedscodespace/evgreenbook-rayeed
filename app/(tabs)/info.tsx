import React from 'react';
import { Text, StyleSheet, ScrollView, View, StatusBar, useColorScheme } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Animatable from 'react-native-animatable';
import { Collapsible } from '@/components/ui/collapsible';
import { Strings } from '@/constants/strings';
import { Colors } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';

export default function Info() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView>
        <View style={styles.scrollView}>

          {/* Gradient Header */}
          <LinearGradient
            colors={[theme.primary, theme.primaryContainer]}
            style={styles.gradientHeader}
          >
            <Animatable.Text
              animation="fadeInDown"
              duration={700}
              style={[styles.headerTitle, { color: theme.onPrimary }]}
            >
              Learn More
            </Animatable.Text>
          </LinearGradient>

          {/* Section 1 */}
          <Animatable.View animation="fadeInUp" delay={100} style={styles.card}>
            <Collapsible
              title="What is the Green Book?"
              icon={<Ionicons name="book-outline" size={22} color={theme.primary} />}
            >
              <Text style={[styles.infoText, { color: theme.onSurfaceVariant }]}>
                {Strings.greenbookInfoText}
              </Text>
            </Collapsible>
          </Animatable.View>

          {/* Section 2 */}
          <Animatable.View animation="fadeInUp" delay={250} style={styles.card}>
            <Collapsible
              title="Why should I use an EV?"
              icon={<Ionicons name="flash-outline" size={22} color={theme.primary} />}
            >
              <Text style={[styles.infoText, { color: theme.onSurfaceVariant }]}>
                {Strings.evInfoText}
              </Text>
            </Collapsible>
          </Animatable.View>

          {/* Section 3 */}
          <Animatable.View animation="fadeInUp" delay={400} style={styles.card}>
            <Collapsible
              title="How do I maintain my EV?"
              icon={<Ionicons name="construct-outline" size={22} color={theme.primary} />}
            >
              <Text style={[styles.infoText, { color: theme.onSurfaceVariant }]}>
                {Strings.evMaintenanceText}
              </Text>
            </Collapsible>
          </Animatable.View>

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    marginHorizontal: 24,
    paddingTop: StatusBar.currentHeight ? StatusBar.currentHeight + 10 : 40,
    rowGap: 20,
  },

  // Gradient Header Styling
  gradientHeader: {
    paddingVertical: 40,
    paddingHorizontal: 25,
    borderRadius: 20,
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: 'bold',
  },

  // Card Styling
  card: {
    backgroundColor: '#ffffff10', // slightly transparent for theme blending
    padding: 16,
    borderRadius: 16,
    elevation: 2,

    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },

  infoText: {
    fontSize: 16,
    fontFamily: 'sans-serif',
    textAlign: 'left',
    lineHeight: 22,
  },
});
