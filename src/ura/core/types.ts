export type Tag = string | Function;
export type Props = { [key: string]: any };

export type Frame = {
  func: Function;
  states: any[];
  index: number;
  childIndex: number;
  kids: Frame[];
  props?: Props;
  children?: any;
  nodes: Node[];
  execCleanups?: Function[];
  holds?: Function[];
  key?: string | number;
  scope?: string;
};

export type Comp = {
  kind: "comp";
  fn: Function;
  props: Props;
  children: any[];
  key?: string | number;
};

export type Exec = {
  kind: "exec";
  call?: Function;
};

declare global {
  namespace JSX {
    type Element = any;
    interface IntrinsicElements {
      [name: string]: any;
    }
    interface ElementChildrenAttribute {
      children: {};
    }
  }
}
