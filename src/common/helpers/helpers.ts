import { IFilterDto, IFilterResponse, IPaginationResponse } from "../dto/filter.dto";
import mongoose from "mongoose";

export const getPaginationData = (payload: IFilterDto): IFilterResponse => {
  const { page, limit } = payload;

  const _page = Number(page) || 1;
  const _limit = Number(limit) || 10;
  const skip = (_page - 1) * _limit;

  return { limit: _limit, skip, page: _page };
};

export const getDataPaginationData = (payload: IFilterDto): IPaginationResponse => {
  const { page, limit } = payload;

  const _page = Number(page) || 1;
  const _limit = Number(limit) || 10;

  return { perPage: _limit, page: _page }
};

export const convertToObjectId = (id: string) => {
  return new mongoose.Types.ObjectId(id);
};

export const allowedSchoolLevels = [100, 200, 300, 400, 500, 600];

export const semesters = [1,2];

export const checkIfValidUUID = (str: string) => {
  // Regular expression to check if string is a valid UUID
  const regexExp = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/gi;
  return regexExp.test(str);
}