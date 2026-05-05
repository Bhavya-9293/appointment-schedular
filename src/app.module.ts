import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Doctor } from './modules/doctors/doctor.entity';
import { DoctorsModule } from './modules/doctors/doctors.module';
import { Appointment } from './modules/appointments/appointment.entity';
import { DoctorLeave } from './modules/appointments/doctor-leave.entity';
import { ClinicHoliday } from './modules/appointments/clinic-holiday.entity';
import { AppointmentsModule } from './modules/appointments/appointments.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService): TypeOrmModuleOptions => {
        const dbType = cfg.get<string>('DB_TYPE', 'sqlite');
        const entities = [Doctor, Appointment, DoctorLeave, ClinicHoliday];
        if (dbType === 'postgres') {
          return {
            type: 'postgres',
            host: cfg.get<string>('PG_HOST', 'localhost'),
            port: cfg.get<number>('PG_PORT', 5432),
            username: cfg.get<string>('PG_USER', 'postgres'),
            password: cfg.get<string>('PG_PASSWORD', 'postgres'),
            database: cfg.get<string>('PG_DATABASE', 'appointments'),
            entities,
            synchronize: true,
          };
        }
        return {
          type: 'better-sqlite3',
          database: cfg.get<string>('SQLITE_PATH', './data/app.sqlite'),
          entities,
          synchronize: true,
        };
      },
    }),
    DoctorsModule,
    AppointmentsModule,
  ],
})
export class AppModule {}
