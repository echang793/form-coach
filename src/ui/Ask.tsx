import { ReactNode } from 'react';
import { View } from 'react-native';
import { C, T } from './kit';
export const Ask = ({ q, help, children }: { q: string; help?: string; children?: ReactNode }) => <View style={{ gap: 12 }}><T s="lead" b>{q}</T>{help && <T s="small" c={C.soft} style={{ marginTop: -6 }}>{help}</T>}{children}</View>;
