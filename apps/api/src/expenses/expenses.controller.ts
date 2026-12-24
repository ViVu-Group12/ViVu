import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { BudgetUpdateDto, ExpensesPageQueryDto, ExpenseWriteDto } from './dto.js';
import { ExpensesService } from './expenses.service.js';

@Controller('v1/trips/:tripId')
@UseGuards(SessionGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('budget')
  getBudget(@CurrentPrincipal() p: Principal, @Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.expenses.getBudget(p.id, tripId);
  }

  @Patch('budget')
  updateBudget(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: BudgetUpdateDto,
  ) {
    return this.expenses.updateBudget(p.id, tripId, dto);
  }

  @Get('participants')
  listParticipants(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
  ) {
    return this.expenses.listParticipants(p.id, tripId);
  }

  @Get('expenses')
  listExpenses(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Query() query: ExpensesPageQueryDto,
  ) {
    return this.expenses.listExpenses(p.id, tripId, query.page, query.pageSize);
  }

  @Post('expenses')
  createExpense(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: ExpenseWriteDto,
  ) {
    return this.expenses.createExpense(p.id, tripId, dto);
  }

  @Patch('expenses/:expenseId')
  updateExpense(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @Body() dto: ExpenseWriteDto,
  ) {
    return this.expenses.updateExpense(p.id, tripId, expenseId, dto);
  }

  @Delete('expenses/:expenseId')
  @HttpCode(204)
  deleteExpense(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
  ) {
    return this.expenses.deleteExpense(p.id, tripId, expenseId);
  }

  @Get('balances')
  listBalances(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Query() query: ExpensesPageQueryDto,
  ) {
    return this.expenses.listBalances(p.id, tripId, query.page, query.pageSize);
  }
}
