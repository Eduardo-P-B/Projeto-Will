import { app, BrowserWindow, ipcMain, session, shell } from 'electron';
import path from 'node:path';
import { createPool, type Pool } from 'mysql2/promise';
import { IpcChannels } from '../shared/ipc';
import { ok } from '../shared/result';
import { Container } from './bootstrap/container';
import { EnvironmentConfig } from './infrastructure/config/env';
import { ContentSecurityPolicy } from './infrastructure/security/contentSecurityPolicy';
import { AuthIpcHandlers } from './presentation/ipc/authHandlers';
import { CategoryIpcHandlers } from './presentation/ipc/categoryHandlers';
import { EngagementIpcHandlers } from './presentation/ipc/engagementHandlers';
import { NotificationScheduler } from './infrastructure/scheduler/notificationScheduler';
import { SettingsIpcHandlers } from './presentation/ipc/settingsHandlers';
import { LessonIpcHandlers } from './presentation/ipc/lessonHandlers';
import { LookupIpcHandlers } from './presentation/ipc/lookupHandlers';
import { TheoryIpcHandlers } from './presentation/ipc/theoryHandlers';
import { InstructorIpcHandlers } from './presentation/ipc/instructorHandlers';
import { MaintenanceIpcHandlers } from './presentation/ipc/maintenanceHandlers';
import { StudentIpcHandlers } from './presentation/ipc/studentHandlers';
import { UserIpcHandlers } from './presentation/ipc/userHandlers';
import { VehicleIpcHandlers } from './presentation/ipc/vehicleHandlers';

const RENDERER_ENTRY = path.join(__dirname, '..', 'renderer', 'index.html');
const PRELOAD_ENTRY = path.join(__dirname, '..', 'preload', 'index.js');

/**
 * Processo principal do Electron.
 * Composição, políticas de segurança e registro IPC. Sem regra de negócio.
 */
export class MainApplication {
  private mainWindow: BrowserWindow | null = null;
  private pool: Pool | null = null;
  private container: Container | null = null;
  private notificationScheduler: NotificationScheduler | null = null;

  async start(): Promise<void> {
    await app.whenReady();

    this.pool = this.createPoolIfConfigured();
    this.container = Container.create(
      {
        name: app.getName(),
        version: app.getVersion(),
        isPackaged: app.isPackaged,
      },
      {
        pool: this.pool ?? undefined,
        weatherLocation: this.loadWeatherLocation(),
      },
    );

    this.applySecurityPolicies();
    this.registerIpcHandlers();
    this.createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      }
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    app.on('before-quit', () => {
      this.notificationScheduler?.stop();
      void this.pool?.end();
    });
  }

  private loadWeatherLocation(): { latitude: number; longitude: number } | undefined {
    try {
      return EnvironmentConfig.loadWeatherLocation();
    } catch (error) {
      console.warn(`[main] ${error instanceof Error ? error.message : 'Localização do clima inválida.'} Usando o padrão.`);
      return undefined;
    }
  }

  private createPoolIfConfigured(): Pool | null {
    try {
      const config = EnvironmentConfig.load();
      return createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        waitForConnections: true,
        connectionLimit: 5,
        charset: 'utf8mb4',
        timezone: 'Z',
      });
    } catch {
      // Sem .env/config de banco: app sobe, mas auth depende de banco configurado.
      console.warn('[main] Banco não configurado; autenticação ficará indisponível até configurar .env.');
      return null;
    }
  }

  private applySecurityPolicies(): void {
    ContentSecurityPolicy.applyTo(session.defaultSession);

    app.on('web-contents-created', (_event, contents) => {
      contents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('https://')) {
          void shell.openExternal(url);
        }
        return { action: 'deny' };
      });

      contents.on('will-navigate', (event, url) => {
        if (new URL(url).protocol !== 'file:') {
          event.preventDefault();
        }
      });
    });
  }

  private registerIpcHandlers(): void {
    const container = this.getContainer();
    ipcMain.handle(IpcChannels.appVersion, () => ok(container.appMetadata.version));
    new AuthIpcHandlers(ipcMain, container.authService).register();
    new UserIpcHandlers(ipcMain, container.authService, container.userAdminService).register();
    new StudentIpcHandlers(ipcMain, container.authService, container.studentAdminService).register();
    new InstructorIpcHandlers(ipcMain, container.authService, container.instructorAdminService).register();
    new VehicleIpcHandlers(ipcMain, container.authService, container.vehicleAdminService).register();
    new CategoryIpcHandlers(ipcMain, container.authService, container.categoryAdminService).register();
    new MaintenanceIpcHandlers(ipcMain, container.authService, container.maintenanceAdminService).register();
    new LessonIpcHandlers(ipcMain, container.authService, container.practicalLessonService).register();
    new TheoryIpcHandlers(ipcMain, container.authService, container.theoryAdminService).register();
    new LookupIpcHandlers(ipcMain, container.authService, container.lookupService).register();
    new SettingsIpcHandlers(ipcMain, container.authService, container.settingsService).register();
    new EngagementIpcHandlers(ipcMain, container.authService, container.notificationService, container.evaluationService).register();
    if (this.pool) {
      this.notificationScheduler = new NotificationScheduler(container.notificationService);
      this.notificationScheduler.start();
    }
  }

  private getContainer(): Container {
    if (!this.container) {
      throw new Error('Container não inicializado.');
    }
    return this.container;
  }

  private createMainWindow(): void {
    if (this.mainWindow !== null) {
      this.mainWindow.focus();
      return;
    }

    const container = this.getContainer();
    const window = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 1024,
      minHeight: 640,
      show: false,
      backgroundColor: '#f8f9fa',
      title: 'Autoescola',
      webPreferences: {
        preload: PRELOAD_ENTRY,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        devTools: !container.appMetadata.isPackaged,
      },
    });

    window.once('ready-to-show', () => {
      window.show();
    });

    window.on('closed', () => {
      this.mainWindow = null;
    });

    void window.loadFile(RENDERER_ENTRY);

    this.mainWindow = window;
  }
}

void new MainApplication().start();
