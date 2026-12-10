import type { NAVEnvironment } from '@floriannoever/bc-controladdin-helper/ALEnvironment';

declare global {
    interface Window {
        Microsoft?: {
            Dynamics?: {
                NAV?: {
                    GetEnvironment(): NAVEnvironment;
                    InvokeExtensibilityMethod(
                        name: string,
                        args: unknown[],
                        skipIfBusy?: boolean,
                        successCallback?: () => void,
                        errorCallback?: () => void,
                    ): void;
                    GetImageResource(imageName: string): string;
                    OpenWindow(url: string): void;
                };
            };
        };
    }
}
