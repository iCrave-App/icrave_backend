export interface BaseResponse {
  path: string;
  uri: string;
  timestamp: number;
  organization: string;
  application: string; 
  action: string
  data: object;
  duration: number;
  applicationName: string;
}

export interface IAgoraCreateUserResponse extends BaseResponse {
 entities: Entity[];
}

export interface IAgoraCreateChatGroupResponse extends BaseResponse {
  data: {
    groupid: string;
  }
}

export interface IAgoraEditChatGroupResponse extends BaseResponse {
  data: IAgoraUpdateChatGroupRequest
}

export interface IAgoraDeleteChatGroupResponse extends BaseResponse {
  data: {
    success: Boolean,
    groupid: string;
  }
}

export interface IAgoraChatGroupUserResponse extends BaseResponse {
  data: {
    result: Boolean,
    groupid: string;
    action: string;
    user: string;
  }
}

export interface IAgoraCreateChatGroupRequest {
  groupname: string
  avatar: string
  description: string
  public: boolean
  maxusers?: number
  owner: string
  members?: string[]
}

export interface IAgoraUpdateChatGroupRequest extends IAgoraCreateChatGroupRequest {}

export interface Entity {
  uuid: string
  type: string
  created: number
  modified: number
  username: string
  activated: boolean
}