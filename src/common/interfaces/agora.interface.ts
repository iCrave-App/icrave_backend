export interface BaseResponse {
  path: string;
  uri: string;
  timestamp: number;
  organization: string;
  application: string; 
  action: string
  data: any[];
  duration: number;
  applicationName: string;
}

export interface IAgoraCreateUserResponse extends BaseResponse {
 entities: Entity[];
}

export interface Entity {
  uuid: string
  type: string
  created: number
  modified: number
  username: string
  activated: boolean
}