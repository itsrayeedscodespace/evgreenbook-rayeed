import { BaseToast } from 'react-native-toast-message';
import { Text, View, StyleSheet } from "react-native";
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '@/constants/theme';

export const toastConfig = {
    success: ({ text1, props }: {text1?: string, props: any}) => (
        <View style={[style.iconToast, { backgroundColor: Colors.light.primaryContainer }]}>
            <Ionicons
                name={'checkmark-circle-sharp'}
                color={'#2fa839ff'}
                size={32}
            />
            <Text style={{ flexShrink: 1, fontSize: 13, color: Colors.light.onPrimaryContainer}}>{text1}</Text>
        </View>
    ),
    error: ({ text1, props }: {text1?: string, props: any}) => (
        <View style={[style.iconToast, { backgroundColor: Colors.light.errorContainer }]}>
            <Ionicons
                name={'alert-circle-sharp'}
                color={Colors.light.error}
                size={32}
            />
            <Text style={{ flexShrink: 1, flexWrap: 'wrap', fontSize: 13, color: Colors.light.onErrorContainer}}>{text1}</Text>
        </View>
    )
};

const style = StyleSheet.create({
    iconToast: {
        width: '90%',
        padding: 8,
        borderRadius: 8,
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        columnGap: 8
    }
})