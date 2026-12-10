import ALHelper from '@floriannoever/bc-controladdin-helper';
import './ui/styles.css';
import { CityApp } from './app/city-app';
import { BcHost } from './host/bc-host';
import { isBusinessCentral } from './host/city-host';
import { StandaloneHost } from './host/standalone-host';

function boot(): void {
    if (isBusinessCentral()) {
        new CityApp(ALHelper.ensureHostElement(), new BcHost()).start();
        return;
    }
    const root = document.getElementById('controlAddIn') ?? document.body;
    new CityApp(root, new StandaloneHost()).start();
}

boot();
