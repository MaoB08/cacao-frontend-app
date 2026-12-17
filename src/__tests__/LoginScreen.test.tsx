import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '../screens/LoginScreen';

// Mock de react-navigation
const mockNavigate = jest.fn();
const mockNavigation = { navigate: mockNavigate };

// Mock de Zustand store para pruebas
jest.mock('../store/useAuthStore', () => ({
  useAuthStore: (selector: any) => selector({
    setSession: jest.fn(),
    isConnected: true,
  }),
}));

// Mock de API Axios
jest.mock('../services/api', () => ({
  api: {
    post: jest.fn(),
  },
}));

// Mock de biometricService
jest.mock('../services/biometricService', () => ({
  biometricService: {
    isBiometricsAvailable: jest.fn().mockResolvedValue(false),
    isBiometricsEnabled: jest.fn().mockResolvedValue(false),
    isRunningInExpoGo: jest.fn().mockReturnValue(false),
    getSavedEmail: jest.fn().mockResolvedValue(null),
    enableBiometrics: jest.fn().mockResolvedValue(true),
    disableBiometrics: jest.fn().mockResolvedValue(undefined),
    authenticate: jest.fn().mockResolvedValue(null),
  },
}));

describe('Pruebas de Validación del Formulario de Login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('debe renderizar correctamente los campos del formulario', async () => {
    const { getByPlaceholderText, getByText } = await render(
      <LoginScreen navigation={mockNavigation} />
    );

    expect(getByPlaceholderText('Ingrese su contacto')).toBeTruthy();
    expect(getByPlaceholderText('••••••••')).toBeTruthy();
    expect(getByText('Iniciar Sesión')).toBeTruthy();
  });

  it('debe mostrar errores de validación si el formulario se envía vacío', async () => {
    const { getByText } = await render(
      <LoginScreen navigation={mockNavigation} />
    );

    await act(async () => {
      fireEvent.press(getByText('Iniciar Sesión'));
    });

    await waitFor(() => {
      expect(getByText('Ingrese su correo o teléfono')).toBeTruthy();
      expect(getByText('La contraseña es requerida')).toBeTruthy();
    });
  });

  it('debe alertar al usuario si intenta usar la huella sin tenerla configurada', async () => {
    const { biometricService } = require('../services/biometricService');
    biometricService.isBiometricsAvailable.mockResolvedValue(true);
    biometricService.isBiometricsEnabled.mockResolvedValue(false);
    
    const { Alert } = require('react-native');
    const spyAlert = jest.spyOn(Alert, 'alert');

    const { findByText } = await render(
      <LoginScreen navigation={mockNavigation} />
    );

    const biometricButton = await findByText('Huella');
    fireEvent.press(biometricButton);

    await waitFor(() => {
      expect(spyAlert).toHaveBeenCalledWith(
        'Huella no configurada',
        'Por favor, inicie sesión con su correo y contraseña primero para activar el inicio con huella.'
      );
    });
    spyAlert.mockRestore();
  });

  it('no muestra la opción de huella si el teléfono no la admite (p. ej. Expo Go)', async () => {
    const { biometricService } = require('../services/biometricService');
    biometricService.isBiometricsAvailable.mockResolvedValue(false);

    const { queryByText } = await render(<LoginScreen navigation={mockNavigation} />);

    await waitFor(() => expect(biometricService.isBiometricsAvailable).toHaveBeenCalled());
    expect(queryByText('Huella')).toBeNull();
    expect(queryByText('O CONTINUAR CON')).toBeNull();
  });

  it('inicia sesión sin mostrar un saludo modal', async () => {
    const { biometricService } = require('../services/biometricService');
    biometricService.isBiometricsAvailable.mockResolvedValue(false);
    const { api } = require('../services/api');
    api.post.mockResolvedValue({
      data: { accessToken: 'a', refreshToken: 'r', user: { nombre: 'Juan', rol: 'AGRICULTOR' } },
    });
    const spyAlert = jest.spyOn(require('react-native').Alert, 'alert');

    const { getByPlaceholderText, getByText } = await render(<LoginScreen navigation={mockNavigation} />);
    fireEvent.changeText(getByPlaceholderText('Ingrese su contacto'), 'agricultor@cacao.com');
    fireEvent.changeText(getByPlaceholderText('••••••••'), 'Password123');
    await act(async () => {
      fireEvent.press(getByText('Iniciar Sesión'));
    });

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/login', expect.anything()));
    expect(spyAlert).not.toHaveBeenCalled();
    spyAlert.mockRestore();
  });
});
