import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { DoctorLeavesService } from './doctor-leaves.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly leaveService: DoctorLeavesService) {}

  @Get('doctors/:id/leaves')
  listDoctorLeaves(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.leaveService.findLeaves(id);
  }

  @Get('clinic/closures')
  listClosures() {
    return this.leaveService.getClosures();
  }
}
