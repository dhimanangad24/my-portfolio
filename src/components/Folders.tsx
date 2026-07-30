"use client";

import { Column, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import { folders } from "@/resources";
import styles from "./Folders.module.scss";

export function Folders() {
  return (
    <div className={styles.grid}>
      {folders.map((folder, index) => (
        <SmartLink key={index} href={folder.href} style={{ textDecoration: "none", display: "block" }}>
          <div className={styles.folder}>
            <div className={`${styles.sheet} ${styles.sheetB}`} aria-hidden="true" />
            <div className={`${styles.sheet} ${styles.sheetA}`} aria-hidden="true" />
            <Column
              className={styles.card}
              background="surface"
              border="neutral-alpha-medium"
              radius="l"
              padding="24"
              gap="12"
              fillWidth
            >
              <Row fillWidth horizontal="between" vertical="center" gap="12">
                <Heading as="h3" variant="heading-strong-l">
                  {folder.label}
                </Heading>
                <Text variant="label-default-s" onBackground="neutral-weak">
                  {folder.count}
                </Text>
              </Row>
              <Text variant="body-default-m" onBackground="neutral-weak">
                {folder.blurb}
              </Text>
              <Column gap="4" marginTop="8">
                {folder.items.map((item, itemIndex) => (
                  <Text key={itemIndex} variant="body-default-s" onBackground="neutral-medium">
                    {item}
                  </Text>
                ))}
              </Column>
            </Column>
          </div>
        </SmartLink>
      ))}
    </div>
  );
}
